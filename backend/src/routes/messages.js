import crypto from 'crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import Message from '../models/Message.js';
import Settings from '../models/Settings.js';
import EmailDelivery from '../models/EmailDelivery.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { contactSchema, messagePatchSchema, messageReplySchema, formatZodError } from '../validation/schemas.js';
import { verifyTurnstile } from '../lib/turnstile.js';
import { emailProvider } from '../config/email.js';
import { resolveVisitor } from '../middleware/visitor.js';
import { trackEvent } from '../lib/tracking.js';
import { createNotification } from '../lib/notifications.js';
import { emitToAdmins } from '../lib/realtime.js';
import { queueAdminNotification, queueVisitorAcknowledgement, queueReply, attemptDelivery } from '../lib/mailer.js';
import { escapeRegex, readString, parsePositiveInt } from '../lib/crudRouter.js';
import logger from '../lib/logger.js';

const router = Router();

// Stops someone from flooding the inbox from one address: 5 messages per hour.
const sendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages. Please try again later.' },
});

function clientIp(req) {
  return (req.ip || req.socket.remoteAddress || '').toString().slice(0, 80);
}

// A duplicate is the same email + subject + message body submitted inside one 10-minute window.
function duplicateHash(data) {
  const bucket = Math.floor(Date.now() / (10 * 60 * 1000));
  const normalized = [String(data.email || '').toLowerCase(), String(data.subject || '').trim(), String(data.message || '').trim(), bucket].join('\n');
  return crypto.createHmac('sha256', process.env.JWT_SECRET || 'dev').update(normalized).digest('hex');
}

function cleanPageUrl(value) {
  if (!value || typeof value !== 'string') return '';
  try {
    const url = new URL(value, 'http://placeholder.local');
    return (url.pathname + (url.search ? '' : '')).slice(0, 300);
  } catch (err) {
    return '';
  }
}

// POST /api/messages - the public contact form.
// Order matters: validate -> Turnstile -> dedupe -> persist -> notify/email.
router.post('/', sendLimiter, asyncHandler(async (req, res) => {
  const parsed = contactSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });
  const data = parsed.data;

  // "website" is a hidden honeypot real visitors never fill in. Pretend it worked.
  if (typeof data.website === 'string' && data.website.trim() !== '') {
    return res.status(201).json({ ok: true });
  }

  const turnstile = await verifyTurnstile(data.turnstileToken, clientIp(req));
  if (!turnstile.ok) {
    if (turnstile.error === 'not-configured') {
      logger.warn('Contact form blocked: Turnstile is not configured in production');
    }
    return res.status(403).json({ error: 'Human verification failed. Please refresh the page and try again.' });
  }

  const dedupeHash = duplicateHash(data);
  const existing = await Message.findOne({ dedupeHash }).select('_id');
  if (existing) return res.status(200).json({ ok: true, duplicate: true });

  let saved;
  try {
    saved = await Message.create({
      name: data.name,
      email: data.email,
      subject: data.subject || '',
      message: data.message,
      status: 'new',
      read: false,
      dedupeHash,
      pageUrl: cleanPageUrl(data.pageUrl || req.get('referer')),
      emailStatus: 'pending',
      emailProvider: emailProvider(),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      // Two identical submissions raced: the first one won, both are idempotent.
      return res.status(200).json({ ok: true, duplicate: true });
    }
    throw err;
  }

  // Analytics (never allowed to break the contact submission).
  try {
    const visitor = await resolveVisitor(req, res).catch(function () { return null; });
    await trackEvent({ type: 'contact_submit', visitor, req, path: '/contact', label: 'Contact form' });
  } catch (err) {
    logger.warn('Contact analytics failed', { error: err.message });
  }

  emitToAdmins('inbox:new', saved.toJSON());
  await createNotification({
    type: 'contact_message',
    title: 'New message from ' + saved.name,
    body: (saved.subject ? saved.subject + ' - ' : '') + saved.message.slice(0, 160),
    section: 'inbox',
    data: { messageId: saved.id },
  }).catch(function () {});

  // The message is already safely persisted. Email delivery is tracked separately and
  // failures never turn a saved submission into an error for the visitor.
  try {
    await queueAdminNotification(saved);
    const settings = await Settings.getSingleton();
    if (settings.acknowledgementsEnabled) {
      await queueVisitorAcknowledgement(saved);
    }
  } catch (err) {
    logger.error('Could not queue contact email', { messageId: saved.id, error: err.message });
  }

  res.status(201).json({ ok: true, id: saved.id });
}));

// ---- Admin inbox (contact messages only; appointments live under /api/appointments) ----

router.get('/unread-count', requireAuth, asyncHandler(async (req, res) => {
  const unread = await Message.countDocuments({ read: false, status: { $ne: 'archived' } });
  res.json({ unread });
}));

router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
  const raw = typeof req.query.q === 'string' ? req.query.q : req.query.search;
  const q = readString(raw, 120);
  const status = readString(req.query.status, 20);
  const emailStatus = readString(req.query.emailStatus, 20);
  const filter = {};
  if (status === 'unread') filter.read = false;
  else if (status === 'new' || status === 'read' || status === 'archived') filter.status = status;
  else if (status === 'active') filter.status = { $ne: 'archived' };
  if (emailStatus && ['pending', 'sent', 'delivered', 'bounced', 'failed', 'retrying', 'complained'].includes(emailStatus)) {
    filter.emailStatus = emailStatus;
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }, { subject: pattern }, { message: pattern }];
  }
  const [items, total, unread] = await Promise.all([
    Message.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Message.countDocuments(filter),
    Message.countDocuments({ read: false, status: { $ne: 'archived' } }),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit, unread });
}));

router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ error: 'Not found.' });
  res.json(message);
}));

// PATCH /api/messages/:id   body: { read?: boolean, status?: 'new' | 'read' | 'archived' }
router.patch('/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const parsed = messagePatchSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });

  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ error: 'Not found.' });

  const update = {};
  if (parsed.data.status) {
    update.status = parsed.data.status;
    if (parsed.data.status === 'read') {
      update.read = true;
      update.readAt = message.readAt || new Date();
    } else if (parsed.data.status === 'new') {
      update.read = false;
      update.readAt = null;
    } else if (parsed.data.status === 'archived') {
      update.read = true;
      update.readAt = message.readAt || new Date();
      update.archivedAt = new Date();
    }
  } else if (parsed.data.read !== undefined) {
    if (parsed.data.read) {
      update.read = true;
      update.readAt = message.readAt || new Date();
      if (message.status !== 'archived') update.status = 'read';
    } else {
      update.read = false;
      update.readAt = null;
      if (message.status === 'archived') update.status = 'new';
    }
  } else {
    return res.status(400).json({ error: 'Nothing to update.' });
  }

  const updated = await Message.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: 'after' });
  emitToAdmins('inbox:update', { id: updated.id, ...update });
  res.json(updated);
}));

router.post('/:id/read', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ error: 'Not found.' });
  const update = { read: req.body && req.body.read === false ? false : true };
  update.readAt = update.read ? message.readAt || new Date() : null;
  if (update.read && message.status !== 'archived') update.status = 'read';
  if (!update.read) update.status = 'new';
  const updated = await Message.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: 'after' });
  emitToAdmins('inbox:update', { id: updated.id, ...update });
  res.json(updated);
}));

router.post('/:id/archive', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const archived = req.body && req.body.archived === false ? false : true;
  const update = archived
    ? { status: 'archived', read: true, readAt: new Date(), archivedAt: new Date() }
    : { status: 'read', archivedAt: null };
  const updated = await Message.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: 'after' });
  if (!updated) return res.status(404).json({ error: 'Not found.' });
  emitToAdmins('inbox:update', { id: updated.id, ...update });
  res.json(updated);
}));

// Re-attempts the admin notification email for this message. Provider idempotency keys make
// a manual retry safe even if the previous attempt actually reached Resend.
router.post('/:id/retry', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ error: 'Not found.' });
  const delivery = await EmailDelivery.findOne({ message: message._id, type: 'admin_notification' });
  if (!delivery) return res.status(400).json({ error: 'No email job exists for this message.' });
  if (delivery.status === 'delivered' || delivery.status === 'sent') {
    return res.status(409).json({ error: 'The notification email was already sent.' });
  }
  const attempted = await attemptDelivery(delivery._id, { manual: true });
  const fresh = await Message.findById(message._id);
  if (attempted && attempted.status === 'sent') {
    return res.json({ ok: true, message: fresh });
  }
  res.status(502).json({
    error: (fresh && fresh.emailLastError) || 'The email provider could not send the notification.',
    message: fresh,
  });
}));

// Sends an email reply to the visitor from the verified sender address.
router.post('/:id/reply', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const parsed = messageReplySchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ error: 'Not found.' });

  const delivery = await queueReply(message, parsed.data.body);
  if (delivery && delivery.status === 'sent') {
    const fresh = await Message.findById(message._id);
    emitToAdmins('inbox:update', { id: fresh.id, replyCount: fresh.replyCount, repliedAt: fresh.repliedAt });
    return res.json({ ok: true, message: fresh });
  }
  const error = (delivery && delivery.lastError) || 'The reply could not be sent. Check your email settings.';
  res.status(502).json({ error });
}));

router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const removed = await Message.findByIdAndDelete(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Not found.' });
  await EmailDelivery.deleteMany({ message: removed._id }).catch(function () {});
  emitToAdmins('inbox:removed', { id: req.params.id });
  res.json({ ok: true });
}));

export default router;
