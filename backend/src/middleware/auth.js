import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { csrfTokenForSession, safeEqual } from '../lib/cookies.js';

// Loads the admin belonging to a session cookie token. Returns null when the token is
// missing, expired, forged, or was invalidated by a password change (tokenVersion mismatch).
export async function loadAdminFromToken(token) {
  if (!token || typeof token !== 'string') return null;
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return null;
  }
  if (!payload || payload.role !== 'admin' || !payload.sub || !payload.sid || payload.purpose) return null;

  const admin = await Admin.findById(payload.sub).select('tokenVersion');
  if (!admin) return null;
  if ((admin.tokenVersion || 0) !== (payload.tv || 0)) return null;

  return { id: admin.id, sid: payload.sid, csrfToken: csrfTokenForSession(payload.sid) };
}

// Fast signature-only check used to exclude administrator traffic from public analytics.
export function isAdminCookieToken(token) {
  if (!token || typeof token !== 'string') return false;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return Boolean(payload && payload.role === 'admin' && payload.sub && payload.sid && !payload.purpose);
  } catch (err) {
    return false;
  }
}

export function requireAuth(req, res, next) {
  loadAdminFromToken(req.cookies && req.cookies.token)
    .then(function (admin) {
      if (!admin) return res.status(401).json({ error: 'Please log in.' });
      req.admin = admin;
      next();
    })
    .catch(next);
}

// Double-submit + session-bound CSRF validation for authenticated state-changing requests.
export function requireCsrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const header = req.get('x-csrf-token');
  const cookie = req.cookies && req.cookies.csrf_token;
  const expected = req.admin && req.admin.csrfToken;
  if (!header || !cookie || !expected || !safeEqual(header, cookie) || !safeEqual(header, expected)) {
    return res.status(403).json({ error: 'Security token missing or invalid. Refresh the page and try again.' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, function (err) {
    if (err) return next(err);
    requireCsrf(req, res, next);
  });
}
