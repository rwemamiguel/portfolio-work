import crypto from 'crypto';
import { Router } from 'express';
import Appointment from '../models/Appointment.js';
import asyncHandler from '../lib/asyncHandler.js';
import { safeEqual } from '../lib/cookies.js';
import { claimWebhook, finishWebhook } from '../lib/webhooks.js';
import { createNotification } from '../lib/notifications.js';
import { trackEvent } from '../lib/tracking.js';
import logger from '../lib/logger.js';

const router = Router();

function signatureFor(rawBody) {
  return crypto.createHmac('sha256', process.env.CAL_WEBHOOK_SECRET || '').update(rawBody).digest('hex');
}

function text(value, max = 300) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') {
    if (typeof value === 'object') {
      try {
        return JSON.stringify(value).slice(0, max);
      } catch (err) {
        return '';
      }
    }
    return String(value).slice(0, max);
  }
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function responseValue(responses, key) {
  if (!responses || typeof responses !== 'object') return '';
  const entry = responses[key];
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  if (typeof entry === 'object') return entry.value || entry.label || '';
  return '';
}

function isHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value);
}

// Only ever store http(s) links: these values are rendered as clickable anchor hrefs in
// the dashboard, and anything else (javascript:, data:, …) would be unsafe there.
function safeHttpUrl(value) {
  const cleaned = text(value, 500);
  return isHttpUrl(cleaned) ? cleaned : '';
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function extractLocation(data) {
  const location = data.location;
  if (!location) return { location: text(data.location || '', 300), meetingUrl: '' };
  if (typeof location === 'string') {
    return { location: text(location, 300), meetingUrl: isHttpUrl(location) ? location : '' };
  }
  if (typeof location === 'object') {
    const address = text(location.address || location.value || location.label || '', 300);
    const url = isHttpUrl(location.link || location.url) ? location.link || location.url : '';
    return { location: address || url, meetingUrl: url };
  }
  return { location: '', meetingUrl: '' };
}

function normalizeBody(body) {
  const trigger = text(body.triggerEvent || body.event || body.type || '', 80).toUpperCase();
  const data = body.payload && typeof body.payload === 'object' ? body.payload : body;
  const attendees = Array.isArray(data.attendees) ? data.attendees : [];
  const attendee = attendees[0] || data.attendee || {};
  const organizer = data.organizer && typeof data.organizer === 'object' ? data.organizer : data.organiser || {};
  const responses = data.responses && typeof data.responses === 'object' ? data.responses : {};
  const loc = extractLocation(data);

  const attendeeName = text(
    attendee.name || data.attendeeName || responseValue(responses, 'name') || data.responses?.name?.value || '',
    120
  );
  const attendeeEmail = text(
    attendee.email || data.attendeeEmail || responseValue(responses, 'email') || data.responses?.email?.value || '',
    200
  ).toLowerCase();
  const attendeeTimezone = text(
    attendee.timeZone || attendee.timezone || responseValue(responses, 'timeZone') || data.attendeeTimezone || '',
    80
  );
  const organizerTimezone = text(organizer.timeZone || organizer.timezone || data.organizerTimezone || '', 80);

  const eventType = data.eventType && typeof data.eventType === 'object' ? data.eventType : {};
  return {
    trigger,
    uid: text(data.uid || data.bookingUid || data.bookingId || data.id || body.uid || '', 160),
    eventTypeId: text(data.eventTypeId || eventType.id || eventType.slug || '', 80),
    calBookingUrl: safeHttpUrl(data.url) || safeHttpUrl(data.bookingUrl),
    eventTitle: text(data.title || data.eventTitle || eventType.title || eventType.slug || 'Appointment', 200) || 'Appointment',
    attendeeName,
    attendeeEmail,
    attendeeTimezone,
    organizerName: text(organizer.name || data.organizerName || '', 120),
    organizerEmail: text(organizer.email || data.organizerEmail || '', 200).toLowerCase(),
    organizerTimezone,
    startTime: parseDate(data.startTime || data.start),
    endTime: parseDate(data.endTime || data.end),
    timezone: attendeeTimezone || organizerTimezone || text(data.timeZone || '', 80) || 'UTC',
    meetingUrl:
      safeHttpUrl(data.meetingUrl) ||
      safeHttpUrl(data.videoCallUrl) ||
      safeHttpUrl(data.metadata?.videoCallUrl) ||
      safeHttpUrl(loc.meetingUrl),
    location: loc.location,
    additionalInfo: text(data.additionalInformation || data.additionalNotes || data.description || '', 2000),
    cancellationReason: text(data.cancellationReason || data.cancellation?.reason || body.cancellationReason || '', 500),
    rescheduleUid: text(data.rescheduleUid || data.rescheduling?.uid || data.previousBookingUid || '', 160),
    webhookCreatedAt: parseDate(body.createdAt || data.createdAt) || new Date(),
  };
}

function bookingFields(n, status) {
  const fields = {
    calBookingUid: n.uid,
    calEventTypeId: n.eventTypeId,
    calBookingUrl: n.calBookingUrl,
    eventTitle: n.eventTitle,
    attendeeName: n.attendeeName,
    attendeeEmail: n.attendeeEmail,
    attendeeTimezone: n.attendeeTimezone,
    organizerName: n.organizerName,
    organizerEmail: n.organizerEmail,
    organizerTimezone: n.organizerTimezone,
    startTime: n.startTime,
    endTime: n.endTime,
    timezone: n.timezone,
    meetingUrl: n.meetingUrl,
    location: n.location,
    additionalInfo: n.additionalInfo,
    status,
    cancellationReason: status === 'cancelled' || status === 'rejected' ? n.cancellationReason : '',
    rescheduleUid: n.rescheduleUid,
    rawEventType: n.trigger,
    webhookCreatedAt: n.webhookCreatedAt,
    lastSyncedAt: new Date(),
  };
  return fields;
}

// POST /api/webhooks/cal
// Cal.com signs the exact raw request body with HMAC-SHA256 in X-Cal-Signature-256.
router.post('/', asyncHandler(async (req, res) => {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: 'Cal.com webhooks are not configured.' });

  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : '');
  if (!rawBody || rawBody.length === 0) return res.status(400).json({ error: 'Empty webhook body.' });

  const provided = String(req.get('x-cal-signature-256') || '').trim().toLowerCase();
  const expected = signatureFor(rawBody);
  if (!provided || !safeEqual(provided, expected)) {
    logger.warn('Rejected Cal.com webhook with invalid signature', { requestId: req.id });
    return res.status(401).json({ error: 'Invalid signature.' });
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString('utf8'));
  } catch (err) {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Invalid payload.' });
  }

  const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
  const eventKey = payloadHash;
  const n = normalizeBody(body);

  const claim = await claimWebhook({
    provider: 'cal',
    eventKey,
    eventType: n.trigger,
    payloadHash,
  });
  if (claim.status === 'duplicate') {
    return res.json({ received: true, duplicate: true });
  }

  try {
    const handled = ['BOOKING_CREATED', 'BOOKING_RESCHEDULED', 'BOOKING_CANCELLED', 'BOOKING_REJECTED'];
    if (!handled.includes(n.trigger)) {
      await finishWebhook(claim.record);
      return res.json({ received: true, ignored: true });
    }
    if (!n.uid) throw new Error('Webhook payload has no booking uid.');

    const existing = await Appointment.findOne({ calBookingUid: n.uid });
    const hasTimes = Boolean(n.startTime && n.endTime);

    if (n.trigger === 'BOOKING_CREATED') {
      if (!hasTimes) throw new Error('BOOKING_CREATED payload is missing startTime/endTime.');
      const fields = bookingFields(n, 'scheduled');
      if (!existing) {
        await Appointment.create({ ...fields, rawPayload: body });
        await trackEvent({ type: 'booking_created', path: '/appointments', label: n.eventTitle || 'Appointment', meta: { uid: n.uid } });
        await createNotification({
          type: 'appointment_created',
          title: 'New appointment: ' + (n.attendeeName || 'Guest'),
          body: n.eventTitle + ' - ' + n.startTime.toISOString(),
          section: 'appointments',
          data: { uid: n.uid, appointmentId: null },
          dedupeKey: 'cal-created:' + n.uid,
        }).catch(function () {});
      } else {
        await Appointment.updateOne({ _id: existing._id }, { $set: { ...fields, rawPayload: body } });
      }
    } else if (n.trigger === 'BOOKING_RESCHEDULED') {
      if (!hasTimes) throw new Error('BOOKING_RESCHEDULED payload is missing startTime/endTime.');
      const fields = bookingFields(n, 'rescheduled');
      const previousUid = n.rescheduleUid && n.rescheduleUid !== n.uid ? n.rescheduleUid : '';
      if (!existing) {
        await Appointment.create({ ...fields, rawPayload: body });
        await trackEvent({ type: 'booking_rescheduled', path: '/appointments', label: n.eventTitle || 'Appointment', meta: { uid: n.uid, previousUid } });
      } else {
        await Appointment.updateOne({ _id: existing._id }, { $set: { ...fields, rawPayload: body } });
      }
      if (previousUid) {
        await Appointment.updateOne(
          { calBookingUid: previousUid },
          { $set: { status: 'rescheduled', rescheduledToUid: n.uid, lastSyncedAt: new Date() } }
        );
      }
      await createNotification({
        type: 'appointment_rescheduled',
        title: 'Appointment rescheduled: ' + (n.attendeeName || 'Guest'),
        body: n.eventTitle + ' - ' + n.startTime.toISOString(),
        section: 'appointments',
        data: { uid: n.uid, previousUid },
        dedupeKey: 'cal-rescheduled:' + n.uid,
      }).catch(function () {});
    } else if (n.trigger === 'BOOKING_CANCELLED' || n.trigger === 'BOOKING_REJECTED') {
      const status = n.trigger === 'BOOKING_CANCELLED' ? 'cancelled' : 'rejected';
      if (existing) {
        await Appointment.updateOne(
          { _id: existing._id },
          {
            $set: {
              status,
              cancellationReason: n.cancellationReason,
              rawEventType: n.trigger,
              lastSyncedAt: new Date(),
              ...(hasTimes ? { startTime: n.startTime, endTime: n.endTime, timezone: n.timezone } : {}),
              rawPayload: body,
            },
          }
        );
      } else if (hasTimes) {
        await Appointment.create({ ...bookingFields(n, status), rawPayload: body });
      } else {
        logger.warn('Cal.com cancellation for unknown booking without times; skipped', { uid: n.uid, trigger: n.trigger });
      }
      if (status === 'cancelled') {
        await trackEvent({ type: 'booking_cancelled', path: '/appointments', label: n.eventTitle || 'Appointment', meta: { uid: n.uid } });
      }
      await createNotification({
        type: 'appointment_cancelled',
        title: (status === 'cancelled' ? 'Appointment cancelled: ' : 'Appointment rejected: ') + (n.attendeeName || 'Guest'),
        body: [n.eventTitle, n.cancellationReason].filter(Boolean).join(' - '),
        section: 'appointments',
        data: { uid: n.uid, status },
        dedupeKey: 'cal-' + status + ':' + eventKey,
      }).catch(function () {});
    }

    await finishWebhook(claim.record);
    res.json({ received: true });
  } catch (err) {
    await finishWebhook(claim.record, err);
    logger.error('Cal.com webhook processing failed', { error: err.message, trigger: n.trigger, uid: n.uid });
    res.status(422).json({ error: 'Webhook could not be processed.' });
  }
}));

export default router;
