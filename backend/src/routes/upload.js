import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import cloudinary, { cloudinaryReady } from '../config/cloudinary.js';
import Media from '../models/Media.js';
import Settings from '../models/Settings.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { validateImageFile } from '../lib/uploadValidation.js';
import { escapeRegex, readString, parsePositiveInt } from '../lib/crudRouter.js';
import logger from '../lib/logger.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5 MB
  fileFilter: function (req, file, cb) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    const error = new Error('Only JPEG, PNG, WEBP or GIF images are allowed.');
    error.status = 400;
    cb(error);
  },
});

function uploadBuffer(buffer, options) {
  return new Promise(function (resolve, reject) {
    const timer = setTimeout(function () {
      reject(new Error('Cloudinary did not respond in time.'));
    }, 20000);
    const stream = cloudinary.uploader.upload_stream(options, function (error, result) {
      clearTimeout(timer);
      if (error) reject(new Error('Cloudinary upload failed.'));
      else resolve(result);
    });
    stream.end(buffer);
  });
}

// POST /api/upload   multipart field "image"  ->  { url, publicId, media }
router.post('/', requireAdmin, upload.single('image'), asyncHandler(async (req, res) => {
  if (!cloudinaryReady()) {
    return res.status(503).json({ error: 'Image uploads are not configured yet. Add the CLOUDINARY_* values to the backend environment.' });
  }
  if (!req.file) return res.status(400).json({ error: 'No image received.' });
  const invalid = validateImageFile(req.file);
  if (invalid) return res.status(400).json({ error: invalid });

  let result;
  try {
    result = await uploadBuffer(req.file.buffer, {
      folder: 'portfolio/images',
      resource_type: 'image',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
      transformation: [{ quality: 'auto', fetch_format: 'auto' }],
    });
  } catch (err) {
    logger.error('Image upload failed', { error: err.message });
    return res.status(502).json({ error: 'The image could not be uploaded right now. Please try again.' });
  }

  const media = await Media.create({
    publicId: result.public_id,
    url: result.secure_url,
    type: 'image',
    format: result.format || '',
    bytes: result.bytes || req.file.size || 0,
    width: result.width || 0,
    height: result.height || 0,
    originalName: String(req.file.originalname || '').slice(0, 260),
    folder: result.folder || 'portfolio/images',
  });

  res.status(201).json({ url: media.url, publicId: media.publicId, id: media.id, media });
}));

// GET /api/upload/media?q=...&type=image|resume&page=1&limit=24
router.get('/media', requireAdmin, asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 24), 100);
  const filter = {};
  const type = readString(req.query.type, 20);
  if (type === 'image' || type === 'resume') filter.type = type;
  const q = readString(req.query.q || req.query.search, 120);
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ originalName: pattern }, { publicId: pattern }, { folder: pattern }];
  }
  const [items, total] = await Promise.all([
    Media.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Media.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
}));

router.delete('/media/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const media = await Media.findById(req.params.id);
  if (!media) return res.status(404).json({ error: 'Not found.' });

  // The resume currently served on the public site must not be deleted out from under visitors.
  if (media.type === 'resume') {
    const settings = await Settings.getSingleton();
    if (settings.resumeUrl && settings.resumeUrl === media.url) {
      return res.status(409).json({
        error: 'This is the active resume shown on the public site. Upload a replacement or reset the resume before deleting it.',
      });
    }
  }

  if (cloudinaryReady()) {
    try {
      const result = await cloudinary.uploader.destroy(media.publicId, {
        resource_type: media.type === 'resume' ? 'raw' : 'image',
        invalidate: true,
      });
      if (result && result.result !== 'ok' && result.result !== 'not found') {
        return res.status(502).json({ error: 'Cloudinary could not delete this file right now.' });
      }
    } catch (err) {
      logger.error('Cloudinary delete failed', { error: err.message, publicId: media.publicId });
      return res.status(502).json({ error: 'Cloudinary could not delete this file right now.' });
    }
  }
  await media.deleteOne();
  res.json({ ok: true });
}));

export default router;
