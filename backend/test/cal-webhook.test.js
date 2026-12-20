import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import { startDb, stopDb, resetDb, login, clearIntegrationEnv } from './helpers.js';
import app from '../src/app.js';
import Appointment from '../src/models/Appointment.js';
import WebhookEvent from '../src/models/WebhookEvent.js';
import Notification from '../src/models/Notification.js';
import AnalyticsEvent from '../src/models/AnalyticsEvent.js';

const SECRET = 'cal_webhook_test_secret_123';

before(async () => {
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  process.env.CAL_WEBHOOK_SECRET = SECRET;
  await resetDb();
});

afterEach(() => {
  clearIntegrationEnv();
});

function sign(raw, secret = SECRET) {
  return crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

function sendCal(body, options = {}) {
  const raw = options.raw !== undefined ? options.raw : JSON.stringify(body);
  const signature = options.signature !== undefined ? options.signature : sign(raw, options.secret || SECRET);
  let req = request(app).post('/api/webhooks/cal').set('Content-Type', 'application/json');
  if (signature !== null) req = req.set('X-Cal-Signature-256', signature);
  return req.send(raw);
}

function futureIso(daysFromNow, hour = 9) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

function createdPayload(overrides = {}) {
  const startTime = overrides.startTime || futureIso(3, 9);
  const endTime = overrides.endTime || new Date(new Date(startTime).getTime() + 30 * 60000).toISOString();
  return {
    triggerEvent: 'BOOKING_CREATED',
    createdAt: '2026-12-01T10:00:00.000Z',
    payload: {
      uid: overrides.uid || 'cal-uid-1001',
      eventTypeId: 42,
      eventType: { id: 42, slug: 'intro-call', title: 'Intro Call' },
      title: 'Intro Call between Ada Visitor and Miguel',
      startTime,
      endTime,
      attendees: [
        {
          name: overrides.attendeeName || 'Ada Visitor',
          email: overrides.attendeeEmail || 'Ada.Visitor@Example.test',
          timeZone: overrides.attendeeTimezone || 'Africa/Kigali',
        },
      ],
      organizer: { name: 'Miguel Owner', email: 'owner@example.test', timeZone: 'Europe/London' },
      location: overrides.location || 'https://meet.google.com/abc-defg-hij',
      additionalInformation: 'Would like to discuss backend architecture.',
      ...(overrides.payload || {}),
    },
    ...(overrides.top || {}),
  };
}

function followUpPayload(triggerEvent, uid, extra = {}) {
  return {
    triggerEvent,
    createdAt: '2026-12-02T10:00:00.000Z',
    payload: {
      uid,
      eventTypeId: 42,
      eventType: { slug: 'intro-call', title: 'Intro Call' },
      title: 'Intro Call',
      attendees: [{ name: 'Ada Visitor', email: 'ada.visitor@example.test', timeZone: 'Africa/Kigali' }],
      organizer: { name: 'Miguel Owner', email: 'owner@example.test', timeZone: 'Europe/London' },
      ...extra,
    },
  };
}

// ---------------------------------------------------------------------------

test('the webhook answers 503 when no Cal.com signing secret is configured', async () => {
  delete process.env.CAL_WEBHOOK_SECRET;
  const res = await sendCal(createdPayload());
  assert.equal(res.status, 503);
  assert.match(res.body.error, /not configured/i);
  assert.equal(await Appointment.countDocuments(), 0);
});

test('missing, forged or mismatched signatures are rejected before anything is stored', async () => {
  const payload = createdPayload();
  const raw = JSON.stringify(payload);

  const missing = await sendCal(payload, { signature: null });
  assert.equal(missing.status, 401);
  assert.equal(missing.body.error, 'Invalid signature.');

  const wrongSecret = await sendCal(payload, { signature: sign(raw, 'not-the-right-secret') });
  assert.equal(wrongSecret.status, 401);

  const garbage = await sendCal(payload, { signature: 'zzzz' });
  assert.equal(garbage.status, 401);

  // A valid signature for a different body must not be accepted for this body.
  const otherRaw = JSON.stringify(createdPayload({ uid: 'other-uid' }));
  const swapped = await sendCal(payload, { signature: sign(otherRaw) });
  assert.equal(swapped.status, 401);

  // Uppercase hex (as some proxies normalise it) is still the same signature.
  const uppercase = await sendCal(payload, { signature: sign(raw).toUpperCase() });
  assert.equal(uppercase.status, 200);
  assert.equal(await Appointment.countDocuments(), 1, 'only the correctly signed request was processed');
});

test('BOOKING_CREATED stores a scheduled appointment, a notification and a booking analytics event', async () => {
  const payload = createdPayload();
  const raw = JSON.stringify(payload);
  const res = await sendCal(payload);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { received: true });

  const appointment = await Appointment.findOne({ calBookingUid: 'cal-uid-1001' });
  assert.ok(appointment);
  assert.equal(appointment.status, 'scheduled');
  assert.equal(appointment.eventTitle, 'Intro Call between Ada Visitor and Miguel');
  assert.equal(appointment.calEventTypeId, '42');
  assert.equal(appointment.attendeeName, 'Ada Visitor');
  assert.equal(appointment.attendeeEmail, 'ada.visitor@example.test');
  assert.equal(appointment.attendeeTimezone, 'Africa/Kigali');
  assert.equal(appointment.organizerName, 'Miguel Owner');
  assert.equal(appointment.organizerTimezone, 'Europe/London');
  assert.equal(appointment.timezone, 'Africa/Kigali');
  assert.equal(appointment.startTime.toISOString(), payload.payload.startTime);
  assert.equal(appointment.endTime.toISOString(), payload.payload.endTime);
  assert.equal(appointment.meetingUrl, 'https://meet.google.com/abc-defg-hij');
  assert.equal(appointment.location, 'https://meet.google.com/abc-defg-hij');
  assert.equal(appointment.additionalInfo, 'Would like to discuss backend architecture.');
  assert.equal(appointment.calBookingUrl, '');
  assert.equal(appointment.cancellationReason, '');
  assert.equal(appointment.rawEventType, 'BOOKING_CREATED');
  assert.deepEqual(appointment.rawPayload, payload);

  const event = await WebhookEvent.findOne({ provider: 'cal' });
  assert.equal(event.status, 'processed');
  assert.equal(event.eventType, 'BOOKING_CREATED');
  assert.equal(event.eventKey, crypto.createHash('sha256').update(raw).digest('hex'));
  assert.ok(event.processedAt instanceof Date);

  const note = await Notification.findOne({ type: 'appointment_created' });
  assert.ok(note);
  assert.equal(note.section, 'appointments');
  assert.match(note.title, /New appointment: Ada Visitor/);

  const tracked = await AnalyticsEvent.findOne({ type: 'booking_created' });
  assert.ok(tracked);
  assert.equal(tracked.meta.uid, 'cal-uid-1001');
});

test('delivering the exact same webhook again is idempotent', async () => {
  const payload = createdPayload();
  const first = await sendCal(payload);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body, { received: true });

  const second = await sendCal(payload);
  assert.equal(second.status, 200);
  assert.deepEqual(second.body, { received: true, duplicate: true });

  assert.equal(await Appointment.countDocuments(), 1);
  assert.equal(await WebhookEvent.countDocuments({ provider: 'cal' }), 1);
  assert.equal(await Notification.countDocuments({ type: 'appointment_created' }), 1);
  assert.equal(await AnalyticsEvent.countDocuments({ type: 'booking_created' }), 1);
});

test('BOOKING_RESCHEDULED creates the new booking and marks the old one as superseded without deleting it', async () => {
  const original = createdPayload({ uid: 'cal-uid-old', startTime: futureIso(2, 9) });
  assert.equal((await sendCal(original)).status, 200);

  const newStart = futureIso(5, 14);
  const rescheduled = followUpPayload('BOOKING_RESCHEDULED', 'cal-uid-new', {
    rescheduleUid: 'cal-uid-old',
    startTime: newStart,
    endTime: new Date(new Date(newStart).getTime() + 30 * 60000).toISOString(),
  });
  const res = await sendCal(rescheduled);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { received: true });

  const oldRecord = await Appointment.findOne({ calBookingUid: 'cal-uid-old' });
  const newRecord = await Appointment.findOne({ calBookingUid: 'cal-uid-new' });
  assert.ok(oldRecord, 'the old appointment is retained as history');
  assert.ok(newRecord, 'the new appointment is stored under its own uid');
  assert.equal(oldRecord.status, 'rescheduled');
  assert.equal(oldRecord.rescheduledToUid, 'cal-uid-new');
  assert.equal(oldRecord.startTime.toISOString(), original.payload.startTime, 'old times are kept for history');
  assert.equal(newRecord.status, 'rescheduled');
  assert.equal(newRecord.rescheduleUid, 'cal-uid-old');
  assert.equal(newRecord.rescheduledToUid, '');
  assert.equal(newRecord.startTime.toISOString(), newStart);
  assert.equal(newRecord.attendeeEmail, 'ada.visitor@example.test');
  assert.equal(await Appointment.countDocuments(), 2);

  const tracked = await AnalyticsEvent.findOne({ type: 'booking_rescheduled' });
  assert.ok(tracked);
  assert.equal(tracked.meta.uid, 'cal-uid-new');
  assert.equal(tracked.meta.previousUid, 'cal-uid-old');

  const note = await Notification.findOne({ type: 'appointment_rescheduled' });
  assert.ok(note);
  assert.match(note.title, /Appointment rescheduled: Ada Visitor/);

  // Only the active (not superseded) bookings are upcoming.
  const session = await login(app);
  const upcoming = await session.auth(request(app).get('/api/appointments/upcoming'), { csrf: false });
  assert.equal(upcoming.status, 200);
  assert.deepEqual(upcoming.body.items.map((item) => item.calBookingUid), ['cal-uid-new']);
  const upcomingScope = await session.auth(request(app).get('/api/appointments?scope=upcoming'), { csrf: false });
  assert.deepEqual(upcomingScope.body.items.map((item) => item.calBookingUid), ['cal-uid-new']);

  // Duplicate reschedule delivery is ignored.
  const duplicate = await sendCal(rescheduled);
  assert.deepEqual(duplicate.body, { received: true, duplicate: true });
  assert.equal(await Appointment.countDocuments(), 2);
});

test('BOOKING_RESCHEDULED arriving before BOOKING_CREATED still records the booking', async () => {
  const start = futureIso(4, 11);
  const rescheduled = followUpPayload('BOOKING_RESCHEDULED', 'cal-uid-early', {
    startTime: start,
    endTime: new Date(new Date(start).getTime() + 30 * 60000).toISOString(),
    rescheduleUid: 'cal-uid-never-seen',
  });
  const res = await sendCal(rescheduled);
  assert.equal(res.status, 200);
  const record = await Appointment.findOne({ calBookingUid: 'cal-uid-early' });
  assert.ok(record);
  assert.equal(record.status, 'rescheduled');
  assert.equal(record.rescheduleUid, 'cal-uid-never-seen');
  assert.equal(await Appointment.countDocuments(), 1, 'no phantom row is created for the unknown previous uid');
});

test('BOOKING_CANCELLED retains the record with its reason and original times', async () => {
  const original = createdPayload({ uid: 'cal-uid-cancel', startTime: futureIso(6, 10) });
  assert.equal((await sendCal(original)).status, 200);

  const cancelled = followUpPayload('BOOKING_CANCELLED', 'cal-uid-cancel', {
    cancellationReason: 'Attendee has a scheduling conflict',
  });
  const res = await sendCal(cancelled);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { received: true });

  const record = await Appointment.findOne({ calBookingUid: 'cal-uid-cancel' });
  assert.ok(record, 'cancelled appointments are kept');
  assert.equal(record.status, 'cancelled');
  assert.equal(record.cancellationReason, 'Attendee has a scheduling conflict');
  assert.equal(record.rawEventType, 'BOOKING_CANCELLED');
  assert.equal(record.startTime.toISOString(), original.payload.startTime);
  assert.equal(record.endTime.toISOString(), original.payload.endTime);
  assert.equal(await Appointment.countDocuments(), 1);

  const tracked = await AnalyticsEvent.findOne({ type: 'booking_cancelled' });
  assert.ok(tracked);
  assert.equal(tracked.meta.uid, 'cal-uid-cancel');
  const note = await Notification.findOne({ type: 'appointment_cancelled' });
  assert.ok(note);
  assert.match(note.title, /Appointment cancelled: Ada Visitor/);

  const duplicate = await sendCal(cancelled);
  assert.deepEqual(duplicate.body, { received: true, duplicate: true });
  assert.equal(await Notification.countDocuments({ type: 'appointment_cancelled' }), 1);
});

test('cancellation with fresh times updates them, and an unknown booking with times is stored as cancelled', async () => {
  const original = createdPayload({ uid: 'cal-uid-c2', startTime: futureIso(6, 10) });
  assert.equal((await sendCal(original)).status, 200);
  const movedStart = futureIso(7, 15);
  const movedEnd = new Date(new Date(movedStart).getTime() + 30 * 60000).toISOString();
  assert.equal(
    (await sendCal(followUpPayload('BOOKING_CANCELLED', 'cal-uid-c2', { startTime: movedStart, endTime: movedEnd, cancellationReason: 'Rescheduled elsewhere' }))).status,
    200
  );
  const moved = await Appointment.findOne({ calBookingUid: 'cal-uid-c2' });
  assert.equal(moved.startTime.toISOString(), movedStart);
  assert.equal(moved.endTime.toISOString(), movedEnd);
  assert.equal(moved.status, 'cancelled');

  const unknownStart = futureIso(8, 12);
  const unknown = followUpPayload('BOOKING_CANCELLED', 'cal-uid-unknown', {
    startTime: unknownStart,
    endTime: new Date(new Date(unknownStart).getTime() + 30 * 60000).toISOString(),
    cancellationReason: 'Booked by mistake',
  });
  assert.equal((await sendCal(unknown)).status, 200);
  const stored = await Appointment.findOne({ calBookingUid: 'cal-uid-unknown' });
  assert.ok(stored);
  assert.equal(stored.status, 'cancelled');
  assert.equal(stored.cancellationReason, 'Booked by mistake');
  assert.equal(stored.attendeeName, 'Ada Visitor');
});

test('cancellation for an unknown booking without times is acknowledged but creates no record', async () => {
  const payload = followUpPayload('BOOKING_CANCELLED', 'cal-uid-ghost', { cancellationReason: 'Never existed' });
  const res = await sendCal(payload);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { received: true });
  assert.equal(await Appointment.countDocuments(), 0);
  const event = await WebhookEvent.findOne({ provider: 'cal' });
  assert.equal(event.status, 'processed');
  assert.equal(await Notification.countDocuments({ type: 'appointment_cancelled' }), 1);
});

test('BOOKING_REJECTED marks the appointment rejected and keeps the record', async () => {
  const original = createdPayload({ uid: 'cal-uid-reject', startTime: futureIso(9, 8) });
  assert.equal((await sendCal(original)).status, 200);

  const rejected = followUpPayload('BOOKING_REJECTED', 'cal-uid-reject', {
    cancellationReason: 'Organizer is unavailable',
  });
  const res = await sendCal(rejected);
  assert.equal(res.status, 200);

  const record = await Appointment.findOne({ calBookingUid: 'cal-uid-reject' });
  assert.ok(record);
  assert.equal(record.status, 'rejected');
  assert.equal(record.cancellationReason, 'Organizer is unavailable');
  assert.equal(await Appointment.countDocuments(), 1);

  const note = await Notification.findOne({ type: 'appointment_cancelled', 'data.status': 'rejected' });
  assert.ok(note);
  assert.match(note.title, /Appointment rejected: Ada Visitor/);
  assert.equal(await AnalyticsEvent.countDocuments({ type: 'booking_cancelled' }), 0);
});

test('unhandled Cal.com triggers are acknowledged and ignored', async () => {
  const payload = followUpPayload('MEETING_ENDED', 'cal-uid-1001');
  const res = await sendCal(payload);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { received: true, ignored: true });
  assert.equal(await Appointment.countDocuments(), 0);
  const event = await WebhookEvent.findOne({ provider: 'cal' });
  assert.equal(event.eventType, 'MEETING_ENDED');
  assert.equal(event.status, 'processed');
});

test('invalid JSON or non-object bodies are rejected even with a valid signature', async () => {
  const badJson = await sendCal(null, { raw: '{"triggerEvent":' });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.error, 'Invalid JSON payload.');

  const arrayBody = await sendCal(null, { raw: '[1,2,3]' });
  assert.equal(arrayBody.status, 400);
  assert.equal(arrayBody.body.error, 'Invalid payload.');

  const empty = await sendCal(null, { raw: '' });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.error, 'Empty webhook body.');

  assert.equal(await WebhookEvent.countDocuments(), 0);
  assert.equal(await Appointment.countDocuments(), 0);
});

test('an unprocessable payload returns 422, is recorded as failed and is retried on redelivery', async () => {
  const payload = createdPayload({ uid: 'cal-uid-broken' });
  delete payload.payload.startTime;
  delete payload.payload.endTime;

  const first = await sendCal(payload);
  assert.equal(first.status, 422);
  assert.equal(first.body.error, 'Webhook could not be processed.');
  assert.equal(await Appointment.countDocuments(), 0);

  let event = await WebhookEvent.findOne({ provider: 'cal' });
  assert.equal(event.status, 'failed');
  assert.match(event.error, /missing startTime\/endTime/);
  assert.equal(event.attempts, 1);

  const second = await sendCal(payload);
  assert.equal(second.status, 422);
  event = await WebhookEvent.findOne({ provider: 'cal' });
  assert.equal(event.status, 'failed');
  assert.equal(event.attempts, 2);
  assert.equal(await WebhookEvent.countDocuments({ provider: 'cal' }), 1);

  // A corrected payload is a new event and succeeds.
  const fixed = createdPayload({ uid: 'cal-uid-broken' });
  const third = await sendCal(fixed);
  assert.equal(third.status, 200);
  assert.equal(await Appointment.countDocuments(), 1);
  assert.equal(await WebhookEvent.countDocuments({ provider: 'cal' }), 2);
});

test('appointment admin API: auth, filters, search, pagination, private notes and immutable booking state', async () => {
  const startPast = new Date(Date.now() - 3 * 86400000);
  const startSoon = new Date(Date.now() + 2 * 86400000);
  const startLater = new Date(Date.now() + 6 * 86400000);

  await Appointment.create([
    {
      calBookingUid: 'api-uid-past',
      attendeeName: 'Past Person',
      attendeeEmail: 'past@example.test',
      eventTitle: 'Past call',
      startTime: startPast,
      endTime: new Date(startPast.getTime() + 1800000),
      status: 'scheduled',
    },
    {
      calBookingUid: 'api-uid-soon',
      attendeeName: 'Scheduled Person',
      attendeeEmail: 'scheduled@example.test',
      eventTitle: 'Discovery call',
      startTime: startSoon,
      endTime: new Date(startSoon.getTime() + 1800000),
      status: 'scheduled',
    },
    {
      calBookingUid: 'api-uid-later',
      attendeeName: 'Rescheduled Person',
      attendeeEmail: 'moved@example.test',
      eventTitle: 'Follow-up call',
      startTime: startLater,
      endTime: new Date(startLater.getTime() + 1800000),
      status: 'rescheduled',
    },
    {
      calBookingUid: 'api-uid-cancelled',
      attendeeName: 'Cancelled Person',
      attendeeEmail: 'cancelled@example.test',
      eventTitle: 'Cancelled call',
      startTime: startSoon,
      endTime: new Date(startSoon.getTime() + 1800000),
      status: 'cancelled',
      cancellationReason: 'No longer needed',
    },
    {
      calBookingUid: 'api-uid-superseded',
      attendeeName: 'Old Rescheduled Person',
      attendeeEmail: 'old@example.test',
      eventTitle: 'Superseded call',
      startTime: startSoon,
      endTime: new Date(startSoon.getTime() + 1800000),
      status: 'rescheduled',
      rescheduledToUid: 'api-uid-later',
    },
  ]);

  assert.equal((await request(app).get('/api/appointments')).status, 401);
  assert.equal((await request(app).get('/api/appointments/upcoming')).status, 401);

  const session = await login(app);
  const authGet = (url) => session.auth(request(app).get(url), { csrf: false });

  const all = await authGet('/api/appointments');
  assert.equal(all.status, 200);
  assert.equal(all.body.total, 5);
  assert.equal(all.body.pages, 1);
  // Default sort is startTime descending; cancelled records are included.
  const statuses = all.body.items.map((item) => item.status);
  assert.ok(statuses.includes('cancelled'));
  assert.ok(all.body.items.some((item) => item.calBookingUid === 'api-uid-superseded'));

  const upcoming = await authGet('/api/appointments?scope=upcoming');
  const upcomingUids = upcoming.body.items.map((item) => item.calBookingUid).sort();
  assert.deepEqual(upcomingUids, ['api-uid-later', 'api-uid-soon'], 'superseded and cancelled records are not upcoming');

  const upcomingShort = await authGet('/api/appointments/upcoming');
  assert.deepEqual(upcomingShort.body.items.map((item) => item.calBookingUid).sort(), ['api-uid-later', 'api-uid-soon']);

  const past = await authGet('/api/appointments?scope=past');
  const pastUids = past.body.items.map((item) => item.calBookingUid);
  assert.ok(pastUids.includes('api-uid-past'));
  assert.ok(pastUids.includes('api-uid-cancelled'));
  assert.ok(!pastUids.includes('api-uid-soon'));

  const cancelled = await authGet('/api/appointments?status=cancelled');
  assert.equal(cancelled.body.total, 1);
  assert.equal(cancelled.body.items[0].calBookingUid, 'api-uid-cancelled');

  const search = await authGet('/api/appointments?q=MOVED%40EXAMPLE');
  assert.equal(search.body.total, 1, 'search is case-insensitive over attendee fields');
  assert.equal(search.body.items[0].calBookingUid, 'api-uid-later');
  const searchUid = await authGet('/api/appointments?q=api-uid-soon');
  assert.equal(searchUid.body.total, 1);

  const page2 = await authGet('/api/appointments?limit=2&page=2');
  assert.equal(page2.body.items.length, 2);
  assert.equal(page2.body.pages, 3);

  const target = all.body.items.find((item) => item.calBookingUid === 'api-uid-soon');

  // Notes require auth + CSRF and cannot be used to change booking state.
  const anonPatch = await request(app).patch('/api/appointments/' + target.id).send({ internalNote: 'x' });
  assert.equal(anonPatch.status, 401);
  const noCsrf = await session.auth(request(app).patch('/api/appointments/' + target.id), { csrf: false }).send({ internalNote: 'x' });
  assert.equal(noCsrf.status, 403);
  const note = await session.auth(request(app).patch('/api/appointments/' + target.id)).send({
    internalNote: 'Caller prefers morning slots.',
    status: 'cancelled',
  });
  assert.equal(note.status, 200);
  assert.equal(note.body.internalNote, 'Caller prefers morning slots.');
  assert.equal(note.body.status, 'scheduled', 'only verified Cal.com webhooks may change booking state');

  const invalidId = await session.auth(request(app).patch('/api/appointments/nope')).send({ internalNote: 'x' });
  assert.equal(invalidId.status, 400);
  const missing = await session.auth(request(app).patch('/api/appointments/64b7f0c2a1b2c3d4e5f60718')).send({ internalNote: 'x' });
  assert.equal(missing.status, 404);
  const noteTooLong = await session.auth(request(app).patch('/api/appointments/' + target.id)).send({ internalNote: 'x'.repeat(2001) });
  assert.equal(noteTooLong.status, 400);

  const single = await authGet('/api/appointments/' + target.id);
  assert.equal(single.status, 200);
  assert.equal(single.body.internalNote, 'Caller prefers morning slots.');
  const badId = await authGet('/api/appointments/nope');
  assert.equal(badId.status, 400);
});
