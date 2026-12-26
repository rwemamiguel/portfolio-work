import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import Admin from '../models/Admin.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAuth, requireCsrf, requireAdmin } from '../middleware/auth.js';
import { clearAdminSession, setAdminSession } from '../lib/cookies.js';
import { loginSchema, changePasswordSchema, formatZodError } from '../validation/schemas.js';
import { notifySecurity } from '../lib/notifications.js';
import { getIo } from '../lib/realtime.js';

const router = Router();

// Used to equalize timing when no admin exists yet
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8bYh1GZ0T7bFZ5o5G6Q0wD5n8Jk9xS';

// Max 10 login attempts per 15 minutes per IP - slows down password guessing
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in a few minutes.' },
});

function ipFingerprint(req) {
  const ip = req.ip || '';
  return crypto.createHmac('sha256', process.env.JWT_SECRET || '').update(String(ip)).digest('hex').slice(0, 16);
}

// POST /api/auth/login   body: { password }
router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });

    const admin = await Admin.findOne();
    const matches = admin ? await bcrypt.compare(parsed.data.password, admin.passwordHash) : false;
    if (!admin) await bcrypt.compare(parsed.data.password, DUMMY_HASH);
    if (!admin || !matches) {
      const fp = ipFingerprint(req);
      const bucket = Math.floor(Date.now() / (60 * 60 * 1000));
      await notifySecurity('Failed admin login attempt', 'An incorrect password was entered for the admin dashboard.', { fingerprint: fp }).catch(function () {});
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const sid = crypto.randomUUID();
    const csrfToken = setAdminSession(res, admin, sid);
    admin.lastLoginAt = new Date();
    await admin.save();
    res.json({ ok: true, csrfToken });
  })
);

// POST /api/auth/logout - clears the cookie (CSRF protected) and revokes the session
// server-side so copied session/socket tokens and open dashboard sockets stop working.
router.post('/logout', requireAdmin, asyncHandler(async (req, res) => {
  clearAdminSession(res);
  await Admin.findByIdAndUpdate(req.admin.id, { $inc: { tokenVersion: 1 } });
  const io = getIo();
  if (io) {
    for (const [, socket] of io.sockets.sockets) {
      if (socket.data && socket.data.isAdmin) socket.disconnect(true);
    }
  }
  res.json({ ok: true });
}));

// GET /api/auth/me - lets the frontend ask "am I still logged in?" and refresh its CSRF token
router.get('/me', requireAuth, (req, res) => {
  res.json({ ok: true, csrfToken: req.admin.csrfToken });
});

// GET /api/auth/socket-token - a short-lived token the dashboard uses to open its live
// Socket.IO connection (needed when the socket host is on another origin than the site).
router.get('/socket-token', requireAuth, asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.admin.id).select('tokenVersion');
  if (!admin) return res.status(401).json({ error: 'Please log in.' });
  const token = jwt.sign(
    { sub: admin.id, role: 'admin', purpose: 'socket', sid: req.admin.sid, tv: admin.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: '120s' }
  );
  res.json({ token });
}));

// POST /api/auth/change-password - verifies the current password, bumps tokenVersion
// (invalidating every other session) and issues a fresh session for this browser.
router.post(
  '/change-password',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });

    const admin = await Admin.findById(req.admin.id);
    if (!admin) return res.status(401).json({ error: 'Please log in.' });

    const valid = await bcrypt.compare(parsed.data.currentPassword, admin.passwordHash);
    if (!valid) return res.status(400).json({ error: 'The current password is incorrect.' });
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return res.status(400).json({ error: 'Choose a password that is different from the current one.' });
    }

    admin.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    admin.tokenVersion = (admin.tokenVersion || 0) + 1;
    await admin.save();

    const sid = crypto.randomUUID();
    const csrfToken = setAdminSession(res, admin, sid);

    await notifySecurity('Administrator password changed', 'The admin password was changed. All other sessions were signed out.', {});

    // Disconnect any other live dashboard sockets that used the old session version
    const io = getIo();
    if (io) {
      for (const [, socket] of io.sockets.sockets) {
        if (socket.data && socket.data.isAdmin && socket.data.sid && socket.data.sid !== sid) {
          socket.disconnect(true);
        }
      }
    }

    res.json({ ok: true, csrfToken });
  })
);

export default router;
