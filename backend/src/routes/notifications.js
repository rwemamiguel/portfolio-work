import { Router } from 'express';
import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { readString, parsePositiveInt } from '../lib/crudRouter.js';
import { emitToAdmins } from '../lib/realtime.js';

const router = Router();
router.use(requireAdmin);

router.get('/unread-count', asyncHandler(async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ read: false }) });
}));

router.get('/', asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
  const filter = {};
  if (readString(req.query.status, 20) === 'unread') filter.read = false;
  const type = readString(req.query.type, 40);
  if (type) filter.type = type;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ read: false }),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit, unread });
}));

router.post('/read-all', asyncHandler(async (req, res) => {
  const now = new Date();
  await Notification.updateMany({ read: false }, { $set: { read: true, readAt: now } });
  emitToAdmins('notification:update', { all: true });
  res.json({ ok: true });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const read = req.body && req.body.read === false ? false : true;
  const updated = await Notification.findByIdAndUpdate(
    req.params.id,
    { $set: { read, readAt: read ? new Date() : null } },
    { returnDocument: 'after' }
  );
  if (!updated) return res.status(404).json({ error: 'Not found.' });
  emitToAdmins('notification:update', { id: updated.id, read: updated.read });
  res.json(updated);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const removed = await Notification.findByIdAndDelete(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Not found.' });
  res.json({ ok: true });
}));

export default router;
