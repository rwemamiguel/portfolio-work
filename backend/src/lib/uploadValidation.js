// Magic-byte checks: never trust the browser-supplied MIME type alone.
const SIGNATURES = {
  jpeg: function (buf) {
    return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  },
  png: function (buf) {
    return (
      buf.length > 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  },
  gif: function (buf) {
    const head = buf.slice(0, 6).toString('ascii');
    return head === 'GIF87a' || head === 'GIF89a';
  },
  webp: function (buf) {
    return buf.length > 12 && buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  },
  pdf: function (buf) {
    return buf.length > 5 && buf.slice(0, 5).toString('ascii') === '%PDF-';
  },
};

const IMAGE_TYPES = {
  'image/jpeg': { kind: 'jpeg', extensions: ['.jpg', '.jpeg'] },
  'image/png': { kind: 'png', extensions: ['.png'] },
  'image/gif': { kind: 'gif', extensions: ['.gif'] },
  'image/webp': { kind: 'webp', extensions: ['.webp'] },
};

function extensionOf(filename) {
  const match = /\.([a-zA-Z0-9]+)$/.exec(String(filename || ''));
  return match ? '.' + match[1].toLowerCase() : '';
}

export function validateImageFile(file) {
  if (!file || !file.buffer) return 'No image received.';
  const allowed = IMAGE_TYPES[file.mimetype];
  if (!allowed) return 'Only JPEG, PNG, WEBP or GIF images are allowed.';
  const ext = extensionOf(file.originalname);
  if (allowed.extensions.indexOf(ext) === -1) return 'The file extension does not match an allowed image type.';
  if (!SIGNATURES[allowed.kind](file.buffer)) return 'The file content is not a valid ' + allowed.kind.toUpperCase() + ' image.';
  return null;
}

export function validatePdfFile(file) {
  if (!file || !file.buffer) return 'No PDF received.';
  if (file.mimetype !== 'application/pdf') return 'Only PDF files are allowed for the resume upload.';
  if (extensionOf(file.originalname) !== '.pdf') return 'The resume file must have a .pdf extension.';
  if (!SIGNATURES.pdf(file.buffer)) return 'The file content is not a valid PDF document.';
  return null;
}
