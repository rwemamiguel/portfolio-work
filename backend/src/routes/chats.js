import { Router } from 'express';
import mongoose from 'mongoose';
import ChatSession from '../models/ChatSession.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { chatPatchSchema, formatZodError } from '../validation/schemas.js';
import { escapeRegex, readString, parsePositiveInt } from '../lib/crudRouter.js';
import { getIo } from '../lib/realtime.js';

const router = Router();
// GET requests pass straight through; state-changing requests require auth + CSRF.
router.use(requireAdmin);

router.get('/unread-count', asyncHandler(async (req, res) => {
  const unread = await ChatSession.countDocuments({ unreadByAdmin: true, status: 'open' });
  res.json({ unread });
}));

// GET /api/chats?status=open|closed|all&q=...&page=1&limit=20
router.get('/', asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
  const status = readString(req.query.status, 20);
  const filter = {};
  if (status === 'open' || status === 'closed') filter.status = status;
  else if (status !== 'all') filter.status = { $ne: 'closed' };
  const q = readString(req.query.q || req.query.search, 120);
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { 'messages.text': pattern }];
  }
  const [items, total, unread] = await Promise.all([
    ChatSession.find(filter).sort({ lastMessageAt: -1 }).skip((page - 1) * limit).limit(limit),
    ChatSession.countDocuments(filter),
    ChatSession.countDocuments({ unreadByAdmin: true, status: { $ne: 'closed' } }),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit, unread });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const session = await ChatSession.findById(req.params.id);
  if (!session) return res.status(404).json({ error: 'Not found.' });
  res.json(session);
}));

// PATCH /api/chats/:id  body: { unreadByAdmin?: boolean, status?: 'open' | 'closed' }
// status 'closed' is the archive state. Visitors keep their history but cannot send while closed.
router.patch('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const parsed = chatPatchSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });
  const update = {};
  if (parsed.data.unreadByAdmin !== undefined) update.unreadByAdmin = parsed.data.unreadByAdmin;
  if (parsed.data.status !== undefined) {
    update.status = parsed.data.status;
    if (parsed.data.status === 'closed') {
      update.closedAt = new Date();
      update.archivedAt = new Date();
      update.unreadByAdmin = false;
    } else {
      update.closedAt = null;
      update.archivedAt = null;
    }
  }
  if (Object.keys(update).length === 0) return res.status(400).json({ error: 'Nothing to update.' });
  const session = await ChatSession.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: 'after' });
  if (!session) return res.status(404).json({ error: 'Not found.' });
  const io = getIo();
  if (io) {
    io.to('admins').emit('chat:update', session.toJSON());
    if (update.status === 'closed') {
      io.to('chat:' + session.visitorId).emit('chat:closed', { reason: 'This conversation was archived.' });
    }
  }
  res.json(session);
}));

// Convenience endpoint kept for the dashboard's mark-as-read action.
router.post('/:id/read', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const session = await ChatSession.findByIdAndUpdate(req.params.id, { $set: { unreadByAdmin: false } }, { returnDocument: 'after' });
  if (!session) return res.status(404).json({ error: 'Not found.' });
  res.json(session);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const removed = await ChatSession.findByIdAndDelete(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Not found.' });
  const io = getIo();
  if (io) {
    io.to('admins').emit('chat:removed', { id: req.params.id });
    io.to('chat:' + removed.visitorId).emit('chat:closed', { reason: 'This conversation was removed.' });
  }
  res.json({ ok: true });
}));

export default router;
