import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  startDb,
  stopDb,
  resetDb,
  login,
  clearIntegrationEnv,
} from './helpers.js';
import app from '../src/app.js';
import cloudinary from '../src/config/cloudinary.js';
import Media from '../src/models/Media.js';
import Settings from '../src/models/Settings.js';
import Experience from '../src/models/Experience.js';
import Skill from '../src/models/Skill.js';
import Project from '../src/models/Project.js';
import { validateImageFile, validatePdfFile } from '../src/lib/uploadValidation.js';

const VALID = {
  png: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('0000')]),
  jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]),
  gif: Buffer.from('GIF89a' + '.'.repeat(10), 'ascii'),
  gif87: Buffer.from('GIF87a' + '.'.repeat(10), 'ascii'),
  webp: Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0x00, 0x00, 0x00]), Buffer.from('WEBP'), Buffer.from('VP8 ')]),
  pdf: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n', 'ascii'),
};

function setCloudinaryEnv() {
  process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
  process.env.CLOUDINARY_API_KEY = 'demo-key';
  process.env.CLOUDINARY_API_SECRET = 'demo-secret';
}

function mockCloudinary({
  uploadResult,
  uploadError = null,
  destroyResult = { result: 'ok' },
  destroyError = null,
} = {}) {
  const originalUploadStream = cloudinary.uploader.upload_stream;
  const originalDestroy = cloudinary.uploader.destroy;
  const calls = { uploads: [], destroys: [] };

  cloudinary.uploader.upload_stream = function (options, callback) {
    return {
      end(buffer) {
        calls.uploads.push({ options, buffer });
        if (uploadError) return callback(uploadError, null);
        const result = typeof uploadResult === 'function' ? uploadResult(options, buffer) : uploadResult;
        callback(null, result);
      },
    };
  };
  cloudinary.uploader.destroy = async function (publicId, options) {
    calls.destroys.push({ publicId, options });
    if (destroyError) throw destroyError;
    return typeof destroyResult === 'function' ? destroyResult(publicId, options) : destroyResult;
  };

  return {
    calls,
    restore() {
      cloudinary.uploader.upload_stream = originalUploadStream;
      cloudinary.uploader.destroy = originalDestroy;
    },
  };
}

function waitFor(fn, { timeout = 2000, interval = 20 } = {}) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    (async function poll() {
      try {
        const value = await fn();
        if (value) return resolve(value);
        if (Date.now() - started > timeout) return reject(new Error('Timed out waiting for condition'));
        setTimeout(poll, interval);
      } catch (err) {
        reject(err);
      }
    })();
  });
}

function uploadImage(session, attachment) {
  let req = session
    ? session.auth(request(app).post('/api/upload'))
    : request(app).post('/api/upload');
  if (attachment) {
    req = req.attach(attachment.field || 'image', attachment.buffer, {
      filename: attachment.filename,
      contentType: attachment.contentType,
    });
  }
  return req;
}

function uploadResume(session, attachment) {
  let req = session
    ? session.auth(request(app).post('/api/resume/upload'))
    : request(app).post('/api/resume/upload');
  if (attachment) {
    req = req.attach(attachment.field || 'resume', attachment.buffer, {
      filename: attachment.filename,
      contentType: attachment.contentType,
    });
  }
  return req;
}

let restoreCloudinary = null;

before(async () => {
  clearIntegrationEnv();
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  await resetDb();
});

afterEach(() => {
  clearIntegrationEnv();
  if (restoreCloudinary) {
    restoreCloudinary();
    restoreCloudinary = null;
  }
});

// ---------------------------------------------------------------------------
// Magic-byte validation helpers
// ---------------------------------------------------------------------------

test('validateImageFile accepts genuine JPEG, PNG, GIF and WEBP files and rejects everything else', () => {
  assert.equal(validateImageFile({ mimetype: 'image/jpeg', originalname: 'photo.jpg', buffer: VALID.jpeg }), null);
  assert.equal(validateImageFile({ mimetype: 'image/jpeg', originalname: 'photo.JPEG', buffer: VALID.jpeg }), null);
  assert.equal(validateImageFile({ mimetype: 'image/png', originalname: 'shot.png', buffer: VALID.png }), null);
  assert.equal(validateImageFile({ mimetype: 'image/gif', originalname: 'anim.gif', buffer: VALID.gif }), null);
  assert.equal(validateImageFile({ mimetype: 'image/gif', originalname: 'anim.gif', buffer: VALID.gif87 }), null);
  assert.equal(validateImageFile({ mimetype: 'image/webp', originalname: 'pic.webp', buffer: VALID.webp }), null);

  assert.equal(validateImageFile(null), 'No image received.');
  assert.equal(validateImageFile({ mimetype: 'image/png', originalname: 'x.png' }), 'No image received.');

  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.equal(
    validateImageFile({ mimetype: 'image/svg+xml', originalname: 'x.svg', buffer: svg }),
    'Only JPEG, PNG, WEBP or GIF images are allowed.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/svg+xml', originalname: 'x.png', buffer: VALID.png }),
    'Only JPEG, PNG, WEBP or GIF images are allowed.',
    'a mismatched MIME type is not trusted even with valid PNG bytes'
  );

  // Extension checks reject mismatch and missing extensions.
  assert.equal(
    validateImageFile({ mimetype: 'image/png', originalname: 'photo.jpg', buffer: VALID.png }),
    'The file extension does not match an allowed image type.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/png', originalname: 'photo', buffer: VALID.png }),
    'The file extension does not match an allowed image type.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/png', originalname: 'photo.svg', buffer: VALID.png }),
    'The file extension does not match an allowed image type.'
  );

  // Magic bytes must match the declared type.
  assert.equal(
    validateImageFile({ mimetype: 'image/png', originalname: 'photo.png', buffer: VALID.jpeg }),
    'The file content is not a valid PNG image.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/jpeg', originalname: 'photo.jpg', buffer: VALID.png }),
    'The file content is not a valid JPEG image.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/png', originalname: 'photo.png', buffer: Buffer.from('<html>not an image</html>') }),
    'The file content is not a valid PNG image.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/gif', originalname: 'anim.gif', buffer: Buffer.from('GIF88a....') }),
    'The file content is not a valid GIF image.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/webp', originalname: 'pic.webp', buffer: Buffer.from('RIFF0000WAVEfmt ') }),
    'The file content is not a valid WEBP image.'
  );
  // Truncated headers are invalid.
  assert.equal(
    validateImageFile({ mimetype: 'image/png', originalname: 'photo.png', buffer: VALID.png.subarray(0, 8) }),
    'The file content is not a valid PNG image.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/jpeg', originalname: 'photo.jpg', buffer: Buffer.from([0xff, 0xd8, 0xff]) }),
    'The file content is not a valid JPEG image.'
  );
  assert.equal(
    validateImageFile({ mimetype: 'image/webp', originalname: 'pic.webp', buffer: VALID.webp.subarray(0, 12) }),
    'The file content is not a valid WEBP image.'
  );
});

test('validatePdfFile requires a .pdf extension, the PDF MIME type and a %PDF- header', () => {
  assert.equal(validatePdfFile({ mimetype: 'application/pdf', originalname: 'resume.pdf', buffer: VALID.pdf }), null);
  assert.equal(validatePdfFile({ mimetype: 'application/pdf', originalname: 'Resume.PDF', buffer: VALID.pdf }), null);

  assert.equal(validatePdfFile(null), 'No PDF received.');
  assert.equal(validatePdfFile({ mimetype: 'application/pdf', originalname: 'resume.pdf' }), 'No PDF received.');
  assert.equal(
    validatePdfFile({ mimetype: 'application/octet-stream', originalname: 'resume.pdf', buffer: VALID.pdf }),
    'Only PDF files are allowed for the resume upload.'
  );
  assert.equal(
    validatePdfFile({ mimetype: 'application/pdf', originalname: 'resume.docx', buffer: VALID.pdf }),
    'The resume file must have a .pdf extension.'
  );
  assert.equal(
    validatePdfFile({ mimetype: 'application/pdf', originalname: 'resume', buffer: VALID.pdf }),
    'The resume file must have a .pdf extension.'
  );
  assert.equal(
    validatePdfFile({ mimetype: 'application/pdf', originalname: 'resume.pdf', buffer: Buffer.from('just text pretending') }),
    'The file content is not a valid PDF document.'
  );
  assert.equal(
    validatePdfFile({ mimetype: 'application/pdf', originalname: 'resume.pdf', buffer: Buffer.from('%PDF') }),
    'The file content is not a valid PDF document.'
  );
});

// ---------------------------------------------------------------------------
// Auth and CSRF
// ---------------------------------------------------------------------------

test('upload and media routes require authentication and CSRF protection for changes', async () => {
  const png = { buffer: VALID.png, filename: 'photo.png', contentType: 'image/png' };
  const pdf = { buffer: VALID.pdf, filename: 'resume.pdf', contentType: 'application/pdf' };

  assert.equal((await uploadImage(null, png)).status, 401);
  assert.equal((await uploadResume(null, pdf)).status, 401);
  assert.equal((await request(app).get('/api/upload/media')).status, 401);
  assert.equal((await request(app).delete('/api/upload/media/64b7f0c2a1b2c3d4e5f60718')).status, 401);
  assert.equal((await request(app).delete('/api/resume/upload')).status, 401);

  const session = await login(app);
  assert.equal((await uploadImage(session.auth(request(app).post('/api/upload'), { csrf: false }), png)).status, 403);
  assert.equal((await uploadResume(session.auth(request(app).post('/api/resume/upload'), { csrf: false }), pdf)).status, 403);

  const media = await Media.create({ publicId: 'to-delete', url: 'https://example.test/x.png', type: 'image' });
  const deleteMediaNoCsrf = await session.auth(request(app).delete('/api/upload/media/' + media.id), { csrf: false });
  assert.equal(deleteMediaNoCsrf.status, 403);
  assert.ok(await Media.findById(media._id), 'a blocked delete must not remove the record');

  const resetResumeNoCsrf = await session.auth(request(app).delete('/api/resume/upload'), { csrf: false });
  assert.equal(resetResumeNoCsrf.status, 403);

  // Read-only library listing works with just the session cookie.
  const list = await session.auth(request(app).get('/api/upload/media'), { csrf: false });
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 1);
});

// ---------------------------------------------------------------------------
// Image upload route
// ---------------------------------------------------------------------------

test('image upload answers 503 with an honest message when Cloudinary is not configured', async () => {
  const session = await login(app);
  const res = await uploadImage(session, { buffer: VALID.png, filename: 'photo.png', contentType: 'image/png' });
  assert.equal(res.status, 503);
  assert.match(res.body.error, /not configured yet/i);
  assert.equal(await Media.countDocuments(), 0);
});

test('image upload rejects missing files, wrong MIME types, wrong fields, spoofed content and oversized files', async () => {
  setCloudinaryEnv();
  const mock = mockCloudinary({ uploadResult: { secure_url: 'https://example.test/x.png', public_id: 'x' } });
  restoreCloudinary = () => mock.restore();
  const session = await login(app);

  const noFile = await uploadImage(session);
  assert.equal(noFile.status, 400);
  assert.equal(noFile.body.error, 'No image received.');

  const wrongType = await uploadImage(session, {
    buffer: Buffer.from('hello world'),
    filename: 'notes.txt',
    contentType: 'text/plain',
  });
  assert.equal(wrongType.status, 400);
  assert.equal(wrongType.body.error, 'Only JPEG, PNG, WEBP or GIF images are allowed.');

  const svg = await uploadImage(session, {
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    filename: 'vector.svg',
    contentType: 'image/svg+xml',
  });
  assert.equal(svg.status, 400);
  assert.equal(svg.body.error, 'Only JPEG, PNG, WEBP or GIF images are allowed.');

  const wrongField = await uploadImage(session, {
    field: 'file',
    buffer: VALID.png,
    filename: 'photo.png',
    contentType: 'image/png',
  });
  assert.equal(wrongField.status, 400);
  assert.equal(wrongField.body.error, 'Unexpected file field.');

  // The MIME type and filename look right, but the bytes are HTML: magic-byte validation blocks it.
  const spoofed = await uploadImage(session, {
    buffer: Buffer.from('<html><script>alert(1)</script></html>'),
    filename: 'photo.png',
    contentType: 'image/png',
  });
  assert.equal(spoofed.status, 400);
  assert.equal(spoofed.body.error, 'The file content is not a valid PNG image.');

  const wrongExt = await uploadImage(session, {
    buffer: VALID.png,
    filename: 'photo.jpg',
    contentType: 'image/png',
  });
  assert.equal(wrongExt.status, 400);
  assert.equal(wrongExt.body.error, 'The file extension does not match an allowed image type.');

  const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 64, 0);
  VALID.png.copy(oversizedBuffer, 0, 0, 16);
  const oversized = await uploadImage(session, {
    buffer: oversizedBuffer,
    filename: 'huge.png',
    contentType: 'image/png',
  });
  assert.equal(oversized.status, 400);
  assert.equal(oversized.body.error, 'The file is too large. Maximum size is 5 MB.');

  assert.equal(mock.calls.uploads.length, 0, 'nothing invalid should ever reach Cloudinary');
  assert.equal(await Media.countDocuments(), 0);
});

test('a valid image is uploaded with Cloudinary hygiene options and catalogued in the media library', async () => {
  setCloudinaryEnv();
  const mock = mockCloudinary({
    uploadResult: {
      secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/portfolio/images/abc.png',
      public_id: 'portfolio/images/abc',
      format: 'png',
      bytes: 5120,
      width: 1200,
      height: 630,
      folder: 'portfolio/images',
    },
  });
  restoreCloudinary = () => mock.restore();
  const session = await login(app);

  const res = await uploadImage(session, {
    buffer: VALID.png,
    filename: '../weird/../profile shot.PNG',
    contentType: 'image/png',
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.url, 'https://res.cloudinary.com/demo-cloud/image/upload/v1/portfolio/images/abc.png');
  assert.equal(res.body.publicId, 'portfolio/images/abc');
  assert.match(res.body.id, /^[a-f0-9]{24}$/);
  assert.equal(res.body.media.type, 'image');
  assert.equal(res.body.media.format, 'png');
  assert.equal(res.body.media.bytes, 5120);
  assert.equal(res.body.media.width, 1200);
  assert.equal(res.body.media.height, 630);
  // Multer strips path segments from the browser-supplied filename before we store it.
  assert.equal(res.body.media.originalName, 'profile shot.PNG');
  assert.equal(res.body.media.folder, 'portfolio/images');

  assert.equal(mock.calls.uploads.length, 1);
  const call = mock.calls.uploads[0];
  assert.deepEqual(call.buffer, VALID.png);
  assert.equal(call.options.folder, 'portfolio/images');
  assert.equal(call.options.resource_type, 'image');
  assert.deepEqual(call.options.allowed_formats, ['jpg', 'jpeg', 'png', 'webp', 'gif']);
  assert.deepEqual(call.options.transformation, [{ quality: 'auto', fetch_format: 'auto' }]);

  const stored = await Media.findById(res.body.id);
  assert.ok(stored);
  assert.equal(stored.publicId, 'portfolio/images/abc');
  assert.equal(stored.type, 'image');

  const list = await session.auth(request(app).get('/api/upload/media'), { csrf: false });
  assert.equal(list.body.total, 1);
  assert.equal(list.body.items[0].id, res.body.id);
  assert.equal(list.body.items[0].width, 1200);
});

test('a Cloudinary upload failure returns 502 with a safe message and stores no catalogue entry', async () => {
  setCloudinaryEnv();
  const mock = mockCloudinary({ uploadError: new Error('ECONNRESET secret-internal-detail') });
  restoreCloudinary = () => mock.restore();
  const session = await login(app);

  const res = await uploadImage(session, { buffer: VALID.png, filename: 'photo.png', contentType: 'image/png' });
  assert.equal(res.status, 502);
  assert.equal(res.body.error, 'The image could not be uploaded right now. Please try again.');
  assert.equal(JSON.stringify(res.body).includes('ECONNRESET'), false);
  assert.equal(mock.calls.uploads.length, 1);
  assert.equal(await Media.countDocuments(), 0);
});

// ---------------------------------------------------------------------------
// Media library
// ---------------------------------------------------------------------------

test('the media library lists, filters, searches and paginates uploaded files', async () => {
  const base = Date.now() - 100000;
  await Media.create([
    { publicId: 'portfolio/images/one', url: 'https://example.test/one.png', type: 'image', originalName: 'One Hero.png', folder: 'portfolio/images', createdAt: new Date(base + 1) },
    { publicId: 'portfolio/images/two', url: 'https://example.test/two.png', type: 'image', originalName: 'Two Card.png', folder: 'portfolio/images', createdAt: new Date(base + 2) },
    { publicId: 'portfolio/images/three', url: 'https://example.test/three.png', type: 'image', originalName: 'Three .png', folder: 'portfolio/social', createdAt: new Date(base + 3) },
    { publicId: 'portfolio/resumes/resume-old', url: 'https://example.test/old.pdf', type: 'resume', originalName: 'Old Resume.pdf', folder: 'portfolio/resumes', format: 'pdf', createdAt: new Date(base + 4) },
    { publicId: 'portfolio/images/four', url: 'https://example.test/four.png', type: 'image', originalName: 'Four Shot.png', folder: 'portfolio/images', createdAt: new Date(base + 5) },
  ]);

  const session = await login(app);
  const get = (url) => session.auth(request(app).get(url), { csrf: false });

  const all = await get('/api/upload/media');
  assert.equal(all.status, 200);
  assert.equal(all.body.total, 5);
  assert.equal(all.body.page, 1);
  assert.equal(all.body.pages, 1);
  assert.equal(all.body.limit, 24);
  assert.deepEqual(all.body.items.map((item) => item.publicId), [
    'portfolio/images/four',
    'portfolio/resumes/resume-old',
    'portfolio/images/three',
    'portfolio/images/two',
    'portfolio/images/one',
  ]);
  // The stored catalogue is returned (publicId is needed by the delete action).
  assert.ok(all.body.items.every((item) => item.publicId && item.url && item.type));

  const resumes = await get('/api/upload/media?type=resume');
  assert.equal(resumes.body.total, 1);
  assert.equal(resumes.body.items[0].publicId, 'portfolio/resumes/resume-old');

  const images = await get('/api/upload/media?type=image');
  assert.equal(images.body.total, 4);

  const searchName = await get('/api/upload/media?q=THREE');
  assert.equal(searchName.body.total, 1);
  assert.equal(searchName.body.items[0].publicId, 'portfolio/images/three');

  const searchFolder = await get('/api/upload/media?q=resumes');
  assert.equal(searchFolder.body.total, 1);

  const searchPublicId = await get('/api/upload/media?q=images/two');
  assert.equal(searchPublicId.body.total, 1);
  assert.equal(searchPublicId.body.items[0].publicId, 'portfolio/images/two');

  const escaped = await get('/api/upload/media?q=.*');
  assert.equal(escaped.body.total, 0, 'search text must be escaped, not treated as a regex');

  const page1 = await get('/api/upload/media?limit=2&page=1');
  assert.equal(page1.body.pages, 3);
  assert.equal(page1.body.items.length, 2);
  const page3 = await get('/api/upload/media?limit=2&page=3');
  assert.equal(page3.body.items.length, 1);
  assert.equal(page3.body.items[0].publicId, 'portfolio/images/one');
  assert.equal(page3.body.page, 3);
});

test('deleting media requires a valid id, removes Cloudinary files first when configured and reports failures', async () => {
  const session = await login(app);

  const invalid = await session.auth(request(app).delete('/api/upload/media/nope'));
  assert.equal(invalid.status, 400);
  const missing = await session.auth(request(app).delete('/api/upload/media/64b7f0c2a1b2c3d4e5f60718'));
  assert.equal(missing.status, 404);

  // Without Cloudinary configured, the catalogue row is removed (nothing remote to call).
  const offline = await Media.create({ publicId: 'offline-image', url: 'https://example.test/offline.png', type: 'image' });
  const offlineDelete = await session.auth(request(app).delete('/api/upload/media/' + offline.id));
  assert.equal(offlineDelete.status, 200);
  assert.deepEqual(offlineDelete.body, { ok: true });
  assert.equal(await Media.findById(offline._id), null);

  setCloudinaryEnv();
  const image = await Media.create({ publicId: 'portfolio/images/del-1', url: 'https://example.test/del-1.png', type: 'image' });
  const resume = await Media.create({ publicId: 'portfolio/resumes/del-2', url: 'https://example.test/del-2.pdf', type: 'resume' });

  // Successful destroy for an image and a resume (raw resource type).
  let mock = mockCloudinary({ destroyResult: { result: 'ok' } });
  restoreCloudinary = () => mock.restore();

  const delImage = await session.auth(request(app).delete('/api/upload/media/' + image.id));
  assert.equal(delImage.status, 200);
  assert.deepEqual(mock.calls.destroys[0], {
    publicId: 'portfolio/images/del-1',
    options: { resource_type: 'image', invalidate: true },
  });
  assert.equal(await Media.findById(image._id), null);

  const delResume = await session.auth(request(app).delete('/api/upload/media/' + resume.id));
  assert.equal(delResume.status, 200);
  assert.deepEqual(mock.calls.destroys[1], {
    publicId: 'portfolio/resumes/del-2',
    options: { resource_type: 'raw', invalidate: true },
  });
  assert.equal(await Media.findById(resume._id), null);
  mock.restore();
  restoreCloudinary = null;

  // 'not found' on Cloudinary still lets the stale catalogue row be removed.
  const stale = await Media.create({ publicId: 'portfolio/images/stale', url: 'https://example.test/stale.png', type: 'image' });
  mock = mockCloudinary({ destroyResult: { result: 'not found' } });
  restoreCloudinary = () => mock.restore();
  const staleDelete = await session.auth(request(app).delete('/api/upload/media/' + stale.id));
  assert.equal(staleDelete.status, 200);
  assert.equal(await Media.findById(stale._id), null);

  // A Cloudinary error result keeps the row and returns 502.
  const errorResult = await Media.create({ publicId: 'portfolio/images/err', url: 'https://example.test/err.png', type: 'image' });
  mock.restore();
  mock = mockCloudinary({ destroyResult: { result: 'error', error: { message: 'permission denied' } } });
  restoreCloudinary = () => mock.restore();
  const failedResult = await session.auth(request(app).delete('/api/upload/media/' + errorResult.id));
  assert.equal(failedResult.status, 502);
  assert.match(failedResult.body.error, /could not delete this file right now/i);
  assert.ok(await Media.findById(errorResult._id), 'the row must stay when Cloudinary refuses the delete');

  // A thrown network error also returns 502 and keeps the row.
  mock.restore();
  mock = mockCloudinary({ destroyError: new Error('network down') });
  restoreCloudinary = () => mock.restore();
  const thrown = await session.auth(request(app).delete('/api/upload/media/' + errorResult.id));
  assert.equal(thrown.status, 502);
  assert.ok(await Media.findById(errorResult._id));
});

test('the active resume cannot be deleted from the media library until it is replaced or reset', async () => {
  const session = await login(app);
  setCloudinaryEnv();
  const resume = await Media.create({
    publicId: 'portfolio/resumes/active-1',
    url: 'https://example.test/active-1.pdf',
    type: 'resume',
  });
  const settings = await Settings.getSingleton();
  settings.resumeUrl = resume.url;
  await settings.save();

  const mock = mockCloudinary({ destroyResult: { result: 'ok' } });
  restoreCloudinary = () => mock.restore();

  const blocked = await session.auth(request(app).delete('/api/upload/media/' + resume.id));
  assert.equal(blocked.status, 409);
  assert.match(blocked.body.error, /active resume/i);
  assert.equal(mock.calls.destroys.length, 0, 'Cloudinary must not be called for the active resume');
  assert.ok(await Media.findById(resume._id), 'the active resume must stay in the library');

  // Once the site falls back to the generated resume, the same file can be deleted.
  settings.resumeUrl = '';
  await settings.save();
  const allowed = await session.auth(request(app).delete('/api/upload/media/' + resume.id));
  assert.equal(allowed.status, 200);
  assert.equal(await Media.findById(resume._id), null);
});

// ---------------------------------------------------------------------------
// Resume upload and generated resume PDF
// ---------------------------------------------------------------------------

test('resume upload validates configuration, files content and MIME type', async () => {
  const session = await login(app);
  const validAttachment = { buffer: VALID.pdf, filename: 'Miguel Resume.pdf', contentType: 'application/pdf' };

  // Not configured.
  const notConfigured = await uploadResume(session, validAttachment);
  assert.equal(notConfigured.status, 503);
  assert.match(notConfigured.body.error, /Resume uploads are not configured yet/i);

  setCloudinaryEnv();
  let mock = mockCloudinary({
    uploadResult: { secure_url: 'https://res.cloudinary.com/demo/raw/upload/r.pdf', public_id: 'r', bytes: 10, folder: 'portfolio/resumes' },
  });
  restoreCloudinary = () => mock.restore();

  const noFile = await uploadResume(session);
  assert.equal(noFile.status, 400);
  assert.equal(noFile.body.error, 'No PDF received.');

  const wrongType = await uploadResume(session, {
    buffer: VALID.pdf,
    filename: 'resume.pdf',
    contentType: 'application/msword',
  });
  assert.equal(wrongType.status, 400);
  assert.equal(wrongType.body.error, 'Only PDF files are allowed for the resume upload.');

  const wrongField = await uploadResume(session, {
    field: 'file',
    buffer: VALID.pdf,
    filename: 'resume.pdf',
    contentType: 'application/pdf',
  });
  assert.equal(wrongField.status, 400);
  assert.equal(wrongField.body.error, 'Unexpected file field.');

  const spoofed = await uploadResume(session, {
    buffer: Buffer.from('This is not a PDF at all'),
    filename: 'resume.pdf',
    contentType: 'application/pdf',
  });
  assert.equal(spoofed.status, 400);
  assert.equal(spoofed.body.error, 'The file content is not a valid PDF document.');

  const wrongExt = await uploadResume(session, {
    buffer: VALID.pdf,
    filename: 'resume.docx',
    contentType: 'application/pdf',
  });
  assert.equal(wrongExt.status, 400);
  assert.equal(wrongExt.body.error, 'The resume file must have a .pdf extension.');

  // Oversized PDF (>5 MB).
  const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 64, 0);
  VALID.pdf.copy(oversizedBuffer, 0, 0, VALID.pdf.length);
  const oversized = await uploadResume(session, {
    buffer: oversizedBuffer,
    filename: 'resume.pdf',
    contentType: 'application/pdf',
  });
  assert.equal(oversized.status, 400);
  assert.equal(oversized.body.error, 'The file is too large. Maximum size is 5 MB.');

  assert.equal(mock.calls.uploads.length, 0);
  assert.equal(await Media.countDocuments(), 0);

  // Cloudinary failure.
  mock.restore();
  mock = mockCloudinary({ uploadError: new Error('upload failed') });
  restoreCloudinary = () => mock.restore();
  const failed = await uploadResume(session, validAttachment);
  assert.equal(failed.status, 502);
  assert.equal(failed.body.error, 'The resume could not be uploaded right now. Please try again.');
  assert.equal((await Settings.getSingleton()).resumeUrl, '');
  assert.equal(await Media.countDocuments(), 0);
});

test('a valid resume upload updates settings, catalogues the PDF and cleans up the superseded upload', async () => {
  setCloudinaryEnv();
  const settings = await Settings.getSingleton();
  settings.resumeUrl = 'https://res.cloudinary.com/demo-cloud/raw/upload/v1/portfolio/resumes/resume-old.pdf';
  await settings.save();
  const oldMedia = await Media.create({
    publicId: 'portfolio/resumes/resume-old',
    url: settings.resumeUrl,
    type: 'resume',
    format: 'pdf',
    originalName: 'Old Resume.pdf',
    folder: 'portfolio/resumes',
  });

  const mock = mockCloudinary({
    uploadResult: {
      secure_url: 'https://res.cloudinary.com/demo-cloud/raw/upload/v1/portfolio/resumes/resume-123.pdf',
      public_id: 'portfolio/resumes/resume-123',
      bytes: VALID.pdf.length,
      folder: 'portfolio/resumes',
    },
    destroyResult: { result: 'ok' },
  });
  restoreCloudinary = () => mock.restore();
  const session = await login(app);

  const res = await uploadResume(session, {
    buffer: VALID.pdf,
    filename: 'Miguel Resume.pdf',
    contentType: 'application/pdf',
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.url, 'https://res.cloudinary.com/demo-cloud/raw/upload/v1/portfolio/resumes/resume-123.pdf');
  assert.equal(res.body.publicId, 'portfolio/resumes/resume-123');
  assert.equal(res.body.media.type, 'resume');
  assert.equal(res.body.media.format, 'pdf');
  assert.equal(res.body.media.bytes, VALID.pdf.length);
  assert.equal(res.body.media.originalName, 'Miguel Resume.pdf');
  assert.equal(res.body.media.folder, 'portfolio/resumes');
  assert.equal(res.body.settings.resumeUrl, res.body.url);

  assert.equal(mock.calls.uploads.length, 1);
  const upload = mock.calls.uploads[0];
  assert.equal(upload.options.folder, 'portfolio/resumes');
  assert.equal(upload.options.resource_type, 'raw');
  assert.match(upload.options.public_id, /^resume-\d+\.pdf$/);
  assert.deepEqual(upload.buffer, VALID.pdf);

  const saved = await Settings.getSingleton();
  assert.equal(saved.resumeUrl, res.body.url);

  const media = await Media.findById(res.body.media.id);
  assert.ok(media);
  assert.equal(media.publicId, 'portfolio/resumes/resume-123');
  assert.equal(media.type, 'resume');

  // The old active resume is removed from Cloudinary and from the Media Library in the background.
  await waitFor(async () => (await Media.findById(oldMedia._id)) === null);
  assert.deepEqual(mock.calls.destroys, [
    { publicId: 'portfolio/resumes/resume-old', options: { resource_type: 'raw', invalidate: true } },
  ]);
  assert.equal(await Media.countDocuments({ type: 'resume' }), 1);

  // DELETE /api/resume/upload reverts to the database-generated resume and keeps the Media Library entry.
  const reset = await session.auth(request(app).delete('/api/resume/upload'));
  assert.equal(reset.status, 200);
  assert.equal(reset.body.ok, true);
  assert.equal(reset.body.settings.resumeUrl, '');
  assert.equal((await Settings.getSingleton()).resumeUrl, '');
  assert.ok(await Media.findById(res.body.media.id));
});

test('GET /api/resume builds a PDF live from the database', async () => {
  const settings = await Settings.getSingleton();
  settings.fullName = 'Ada Lovelace';
  settings.title = 'Software Engineer';
  settings.tagline = 'Backend systems and reliable APIs.';
  settings.email = 'ada@example.test';
  settings.location = 'Kigali, Rwanda';
  settings.bio = 'Engineer focused on backend systems and reliable web APIs.';
  settings.interests = 'Analytical engines and numerical computing.';
  await settings.save();

  await Experience.create({
    role: 'Backend Engineer',
    company: 'Analytical Engines Ltd',
    employmentType: 'Full-time',
    location: 'Kigali, Rwanda',
    startDate: '2023-01',
    current: true,
    description: 'Built reliable APIs and data pipelines.',
    highlights: ['Designed a queue-backed email delivery system.'],
    technologies: ['Node.js', 'MongoDB'],
    order: 1,
  });
  await Skill.create({ name: 'Node.js', category: 'Backend', proficiency: 90, order: 1 });
  await Skill.create({ name: 'MongoDB', category: 'Databases', proficiency: 85, order: 2 });
  await Project.create({
    title: 'Portfolio Platform',
    slug: 'portfolio-platform',
    description: 'Full-stack portfolio with analytics and chat.',
    technologies: ['React', 'Express', 'MongoDB'],
    liveUrl: 'https://portfolio.example.test',
    published: true,
    featured: true,
  });

  function binaryParser(res, callback) {
    const chunks = [];
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('end', () => callback(null, Buffer.concat(chunks)));
  }

  const res = await request(app).get('/api/resume').buffer(true).parse(binaryParser);
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/pdf/);
  assert.equal(res.headers['content-disposition'], 'attachment; filename="ada-lovelace-resume.pdf"');
  assert.match(res.headers['cache-control'], /no-store/);
  assert.ok(Buffer.isBuffer(res.body));
  assert.equal(res.body.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(res.body.length > 1000, 'generated PDF should have real content, got ' + res.body.length + ' bytes');
  assert.match(res.body.subarray(-32).toString('latin1'), /%%EOF/);

  // With an empty database the endpoint still builds a valid (default) PDF rather than failing.
  await Promise.all([Experience.deleteMany({}), Skill.deleteMany({}), Project.deleteMany({}), Settings.deleteMany({})]);
  const empty = await request(app).get('/api/resume').buffer(true).parse(binaryParser);
  assert.equal(empty.status, 200);
  assert.equal(empty.body.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.match(empty.headers['content-disposition'], /-resume\.pdf"$/);
});
