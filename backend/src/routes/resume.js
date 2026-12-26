import { Router } from 'express';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import cloudinary, { cloudinaryReady } from '../config/cloudinary.js';
import Settings from '../models/Settings.js';
import Experience from '../models/Experience.js';
import Skill from '../models/Skill.js';
import Project from '../models/Project.js';
import Media from '../models/Media.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { validatePdfFile } from '../lib/uploadValidation.js';
import { getIo } from '../lib/realtime.js';
import logger from '../lib/logger.js';

const router = Router();

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Print-friendly greens derived from the site accent (#C6F432 is too light for text on paper).
const ACCENT = '#3F6212';
const ACCENT_DEEP = '#365314';
const INK = '#111827';
const MUTED = '#4B5563';
const LINE = '#E5E7EB';

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: function (req, file, cb) {
    if (file.mimetype === 'application/pdf') return cb(null, true);
    const error = new Error('Only PDF files are allowed for the resume upload.');
    error.status = 400;
    cb(error);
  },
});

// "2024-03" -> "Mar 2024"
function formatMonth(value) {
  if (!value) return '';
  const parts = String(value).split('-');
  if (parts.length < 2) return String(value);
  return (MONTHS[Number(parts[1]) - 1] || '') + ' ' + parts[0];
}

function uploadStream(buffer, options) {
  return new Promise(function (resolve, reject) {
    const timer = setTimeout(function () { reject(new Error('Cloudinary did not respond in time.')); }, 20000);
    const stream = cloudinary.uploader.upload_stream(options, function (error, result) {
      clearTimeout(timer);
      if (error) reject(new Error('Cloudinary upload failed.'));
      else resolve(result);
    });
    stream.end(buffer);
  });
}

// GET /api/resume/upload - public read of whether an uploaded PDF is configured is not needed;
// settings.resumeUrl already exposes it. This route only handles admin uploads/reset.

// POST /api/resume/upload  multipart field "resume" (PDF, max 5 MB)
router.post('/upload', requireAdmin, pdfUpload.single('resume'), asyncHandler(async (req, res) => {
  if (!cloudinaryReady()) {
    return res.status(503).json({ error: 'Resume uploads are not configured yet. Add the CLOUDINARY_* values to the backend environment.' });
  }
  if (!req.file) return res.status(400).json({ error: 'No PDF received.' });
  const invalid = validatePdfFile(req.file);
  if (invalid) return res.status(400).json({ error: invalid });

  let result;
  try {
    result = await uploadStream(req.file.buffer, {
      folder: 'portfolio/resumes',
      resource_type: 'raw',
      public_id: 'resume-' + Date.now() + '.pdf',
    });
  } catch (err) {
    logger.error('Resume upload failed', { error: err.message });
    return res.status(502).json({ error: 'The resume could not be uploaded right now. Please try again.' });
  }

  const settings = await Settings.getSingleton();
  const previousUrl = settings.resumeUrl || '';
  settings.resumeUrl = result.secure_url;
  await settings.save();

  const media = await Media.create({
    publicId: result.public_id,
    url: result.secure_url,
    type: 'resume',
    format: 'pdf',
    bytes: result.bytes || req.file.size || 0,
    originalName: String(req.file.originalname || 'resume.pdf').slice(0, 260),
    folder: result.folder || 'portfolio/resumes',
  });

  // Best-effort cleanup of the previously active uploaded resume (files referenced from the
  // Media Library stay listed until an admin deletes them there).
  if (previousUrl && previousUrl !== result.secure_url) {
    const old = await Media.findOne({ url: previousUrl, type: 'resume' });
    if (old) {
      cloudinary.uploader.destroy(old.publicId, { resource_type: 'raw', invalidate: true })
        .then(function () { return old.deleteOne(); })
        .catch(function () {});
    }
  }

  const io = getIo();
  if (io) io.emit('settings:update', settings.toJSON());
  res.status(201).json({ url: settings.resumeUrl, publicId: media.publicId, media, settings });
}));

// DELETE /api/resume/upload - revert to the PDF generated live from the database
router.delete('/upload', requireAdmin, asyncHandler(async (req, res) => {
  const settings = await Settings.getSingleton();
  settings.resumeUrl = '';
  await settings.save();
  const io = getIo();
  if (io) io.emit('settings:update', settings.toJSON());
  res.json({ ok: true, settings });
}));

// GET /api/resume - builds a PDF from whatever is in the database right now
router.get('/', asyncHandler(async (req, res) => {
  const settings = await Settings.getSingleton();
  const experience = await Experience.find().sort({ order: 1, createdAt: -1 });
  const skills = await Skill.find().sort({ order: 1, createdAt: 1 });
  const projects = await Project.find({ published: { $ne: false } }).sort({ featured: -1, order: 1 }).limit(4);

  const name = settings.fullName || 'Resume';
  const fileName = name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '-resume.pdf';

  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: name + ' - Resume', Author: name } });
  // Default remains a download; ?inline=1 lets the browser preview the PDF in a new tab.
  const inline = req.query.inline === '1' || req.query.inline === 'true';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', (inline ? 'inline' : 'attachment') + '; filename="' + fileName + '"');
  res.setHeader('Cache-Control', 'no-store');
  doc.pipe(res);

  function heading(title) {
    if (doc.y > 700) doc.addPage();
    doc.moveDown(0.9);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ACCENT).text(title.toUpperCase(), { characterSpacing: 1 });
    const y = doc.y + 3;
    doc.moveTo(50, y).lineTo(545, y).lineWidth(0.6).strokeColor(LINE).stroke();
    doc.moveDown(0.6);
    doc.fillColor(INK);
  }

  // ---- Header ----
  doc.font('Helvetica-Bold').fontSize(24).fillColor(INK).text(name.toUpperCase());
  if (settings.title) doc.font('Helvetica-Bold').fontSize(11).fillColor(ACCENT_DEEP).text(settings.title);
  if (settings.tagline) doc.font('Helvetica').fontSize(10.5).fillColor(MUTED).text(settings.tagline);
  function shortLink(url) {
    return String(url || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }
  const contactLine = [settings.location, settings.email, settings.phone, shortLink(settings.linkedinUrl), shortLink(settings.githubUrl)]
    .filter(Boolean)
    .join('   |   ');
  if (contactLine) doc.moveDown(0.4).fontSize(9).fillColor(MUTED).text(contactLine);

  // ---- Profile ----
  if (settings.bio) {
    heading('Profile');
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(settings.bio, { lineGap: 2 });
  }

  // ---- Experience ----
  if (experience.length > 0) {
    heading('Experience');
    experience.forEach(function (job) {
      if (doc.y > 720) doc.addPage();
      const end = job.current ? 'Present' : formatMonth(job.endDate);
      const dates = formatMonth(job.startDate) + (end ? ' - ' + end : '');
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK).text(job.role + ' - ' + job.company);
      doc.font('Helvetica').fontSize(9).fillColor(MUTED).text([dates, job.employmentType, job.location].filter(Boolean).join('   |   '));
      doc.fillColor(INK);
      if (job.description) doc.fontSize(10).text(job.description, { lineGap: 1 });
      (job.highlights || []).forEach(function (line) {
        doc.fontSize(10).text('-  ' + line, { indent: 8 });
      });
      if (job.technologies && job.technologies.length > 0) {
        doc.font('Helvetica-Oblique').fontSize(9).fillColor(MUTED).text('Technologies: ' + job.technologies.join(', '));
        doc.font('Helvetica').fillColor(INK);
      }
      doc.moveDown(0.6);
    });
  }

  // ---- Projects ----
  if (projects.length > 0) {
    heading('Selected Projects');
    projects.forEach(function (project) {
      if (doc.y > 720) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK).text(project.title);
      doc.font('Helvetica').fontSize(10).text(project.description, { lineGap: 1 });
      const stack = (project.technologies || []).slice(0, 10).join(', ');
      if (stack) doc.fontSize(9).fillColor(MUTED).text('Stack: ' + stack);
      const link = project.liveUrl || project.githubUrl;
      if (link) doc.fontSize(9).fillColor(ACCENT_DEEP).text(link);
      doc.fillColor(INK).moveDown(0.5);
    });
  }

  // ---- Skills, grouped by category ----
  if (skills.length > 0) {
    heading('Skills');
    const groups = {};
    skills.forEach(function (skill) {
      if (!groups[skill.category]) groups[skill.category] = [];
      groups[skill.category].push(skill.name);
    });
    Object.keys(groups).forEach(function (category) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(category + ': ', { continued: true });
      doc.font('Helvetica').text(groups[category].join(', '));
    });
  }

  // ---- Interests ----
  if (settings.interests) {
    heading('Interests');
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(settings.interests);
  }

  doc.end();
}));

export default router;
