import crypto from 'crypto';
import { Router } from 'express';
import Appointment from '../models/Appointment.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { appointmentPatchSchema, formatZodError } from '../validation/schemas.js';
import { escapeRegex, readString, parsePositiveInt } from '../lib/crudRouter.js';
import mongoose from 'mongoose';
import { emitToAdmins } from '../lib/realtime.js';

const router = Router();

// GET /api/appointments/upcoming?limit=5 - next scheduled bookings for the overview
router.get('/upcoming', requireAuth, asyncHandler(async (req, res) => {
  const limit = Math.min(parsePositiveInt(req.query.limit, 5), 20);
  const items = await Appointment.find({
    startTime: { $gte: new Date() },
    status: { $in: ['scheduled', 'rescheduled'] },
    rescheduledToUid: '', // superseded bookings stay as history but are not "upcoming"
  })
    .sort({ startTime: 1 })
    .limit(limit);
  res.json({ items });
}));

// GET /api/appointments?scope=upcoming|past|all&status=...&q=...&page=1&limit=20
router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
  const filter = {};
  const scope = readString(req.query.scope, 20);
  if (scope === 'upcoming') {
    filter.startTime = { $gte: new Date() };
    filter.status = { $in: ['scheduled', 'rescheduled'] };
    filter.rescheduledToUid = ''; // superseded bookings stay as history but are not "upcoming"
  } else if (scope === 'past') {
    filter.$or = [{ startTime: { $lt: new Date() } }, { status: { $in: ['cancelled', 'rejected', 'completed'] } }];
  }
  const status = readString(req.query.status, 20);
  if (status && ['scheduled', 'rescheduled', 'cancelled', 'rejected', 'completed'].includes(status)) {
    filter.status = status;
  }
  const from = readString(req.query.from, 40) ? new Date(req.query.from) : null;
  const to = readString(req.query.to, 40) ? new Date(req.query.to) : null;
  if (from && !Number.isNaN(from.getTime())) {
    filter.startTime = { ...(filter.startTime || {}), $gte: from };
  }
  if (to && !Number.isNaN(to.getTime())) {
    filter.startTime = { ...(filter.startTime || {}), $lte: to };
  }
  const q = readString(req.query.q || req.query.search, 120);
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    const searchOr = [{ attendeeName: pattern }, { attendeeEmail: pattern }, { eventTitle: pattern }, { calBookingUid: pattern }];
    if (filter.$or) filter.$and = [{ $or: filter.$or }, { $or: searchOr }], delete filter.$or;
    else filter.$or = searchOr;
  }
  const sortValue = scope === 'upcoming' ? { startTime: 1 } : { startTime: -1 };
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sortValue).skip((page - 1) * limit).limit(limit),
    Appointment.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
}));

router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) return res.status(404).json({ error: 'Not found.' });
  res.json(appointment);
}));

// PATCH /api/appointments/:id - admins may add a private note; booking state only changes via verified webhooks.
router.patch('/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  const parsed = appointmentPatchSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });
  const updated = await Appointment.findByIdAndUpdate(
    req.params.id,
    { $set: { internalNote: parsed.data.internalNote || '' } },
    { returnDocument: 'after' }
  );
  if (!updated) return res.status(404).json({ error: 'Not found.' });
  emitToAdmins('appointment:update', updated.toJSON());
  res.json(updated);
}));

export default router;
