import { API_URL } from '../api/client.js';
import { optimizeImage } from './images.js';

// Resolves asset paths stored in MongoDB for use in <img>/<a> tags.
// - Absolute http(s), data: and blob: URLs (for example Cloudinary uploads) are kept as-is.
// - Backend-hosted /uploads/... paths are prefixed with VITE_API_URL only when the API lives
//   on another origin; in local development Vite proxies /uploads to the backend.
// - Frontend public assets such as /images/profile.jpg stay relative to the site origin.
export function resolveMediaUrl(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  const localPath = raw.charAt(0) === '/' ? raw : '/' + raw;
  if (localPath.startsWith('/uploads/')) return API_URL + localPath;
  return localPath;
}

export function resolveOptimizedMediaUrl(value, width) {
  const url = resolveMediaUrl(value);
  return url && width ? optimizeImage(url, width) : url;
}
