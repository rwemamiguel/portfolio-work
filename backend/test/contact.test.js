import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  startDb,
  stopDb,
  resetDb,
  login,
  fresh,
  clearIntegrationEnv,
  setEmailEnv,
  mockFetch,
  jsonResponse,
  resendSuccess,
  resendFailure,
  parseEmailBody,
} from './helpers.js';
import app from '../src/app.js';
import Message from '../src/models/Message.js';
import EmailDelivery from '../src/models/EmailDelivery.js';
import Notification from '../src/models/Notification.js';
import AnalyticsEvent from '../src/models/AnalyticsEvent.js';
import Settings from '../src/models/Settings.js';
import Appointment from '../src/models/Appointment.js';
import { processDueDeliveries, attemptDelivery } from '../src/lib/mailer.js';

let fetchMock = null;

before(async () => {
  clearIntegrationEnv();
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  await resetDb();
});

afterEach(() => {
  if (fetchMock) {
    fetchMock.restore();
    fetchMock = null;
  }
  clearIntegrationEnv();
});

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function contactBody(overrides = {}) {
  return {
    name: 'Ada Visitor',
    email: 'ada@example.test',
    subject: 'Project enquiry',
    message: 'Hello, I would like to talk about a backend project.',
    ...overrides,
  };
}

function submitContact(body, headers = {}) {
  let req = fresh(request(app).post('/api/messages')).set('User-Agent', BROWSER_UA);
  for (const [key, value] of Object.entries(headers)) req = req.set(key, value);
  return req.send(body);
}

async function seedMessage(overrides = {}) {
  return Message.create({
    name: 'Grace Tester',
    email: 'grace@example.test',
    subject: 'Seeded subject',
    message: 'Seeded body for inbox tests.',
    status: 'new',
    read: false,
    emailStatus: 'pending',
    ...overrides,
  });
}

// ---------------------------------------------------------------------------
// Validation, honeypot, Turnstile
// ---------------------------------------------------------------------------

test('contact validation rejects malformed submissions without persisting anything', async () => {
  fetchMock = mockFetch(async () => {
    throw new Error('fetch must not be called for invalid input');
  });

  const missingName = await submitContact(contactBody({ name: '' }));
  assert.equal(missingName.status, 400);
  assert.match(missingName.body.error, /Name is required/i);

  const badEmail = await submitContact(contactBody({ email: 'not-an-email' }));
  assert.equal(badEmail.status, 400);
  assert.match(badEmail.body.error, /valid email/i);

  const emptyMessage = await submitContact(contactBody({ message: '   ' }));
  assert.equal(emptyMessage.status, 400);

  const tooLong = await submitContact(contactBody({ message: 'x'.repeat(5001) }));
  assert.equal(tooLong.status, 400);

  assert.equal(await Message.countDocuments(), 0);
  assert.equal(fetchMock.calls.length, 0);
});

test('contact names and subjects reject line breaks and control characters', async () => {
  fetchMock = mockFetch(async () => {
    throw new Error('fetch must not be called for invalid input');
  });

  const newlineName = await submitContact(contactBody({ name: 'Ada\r\nBcc: evil@example.test' }));
  assert.equal(newlineName.status, 400);
  assert.match(newlineName.body.error, /control characters/i);

  const controlSubject = await submitContact(contactBody({ subject: 'Hello\u0000World' }));
  assert.equal(controlSubject.status, 400);
  assert.match(controlSubject.body.error, /control characters/i);

  assert.equal(await Message.countDocuments(), 0);
  assert.equal(fetchMock.calls.length, 0);

  // Ordinary punctuation and accents remain valid.
  const valid = await submitContact(
    contactBody({ name: 'Ada Lovelace-Smith', subject: 'Question about C++ & APIs!' })
  );
  assert.equal(valid.status, 201);
  assert.equal(await Message.countDocuments(), 1);
  assert.equal(fetchMock.calls.length, 0);
});

test('the honeypot field pretends success but never stores or emails the submission', async () => {
  setEmailEnv();
  fetchMock = mockFetch(resendSuccess());

  const res = await submitContact(contactBody({ website: 'https://spam.example' }));
  assert.equal(res.status, 201);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(await Message.countDocuments(), 0);
  assert.equal(fetchMock.calls.length, 0);
});

test('Turnstile is verified server-side when configured and blocks failed or missing tokens', async () => {
  process.env.TURNSTILE_SECRET_KEY = 'turnstile-test-secret';
  let verdict = { success: false, 'error-codes': ['invalid-input-response'] };
  fetchMock = mockFetch(async (entry) => {
    if (entry.url.includes('challenges.cloudflare.com/turnstile')) return jsonResponse(verdict);
    throw new Error('Unexpected fetch: ' + entry.url);
  });

  const missing = await submitContact(contactBody());
  assert.equal(missing.status, 403);
  assert.equal(fetchMock.calls.length, 0, 'empty token should fail before calling Cloudflare');

  const failed = await submitContact(contactBody({ turnstileToken: 'bad-token' }));
  assert.equal(failed.status, 403);
  assert.match(failed.body.error, /Human verification failed/i);
  assert.equal(fetchMock.calls.length, 1);
  const firstCall = fetchMock.calls[0];
  assert.equal(firstCall.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.equal(firstCall.options.method, 'POST');
  assert.match(String(firstCall.body), /secret=turnstile-test-secret/);
  assert.match(String(firstCall.body), /response=bad-token/);
  assert.equal(await Message.countDocuments(), 0);

  verdict = { success: true };
  const passed = await submitContact(contactBody({ turnstileToken: 'good-token' }));
  assert.equal(passed.status, 201);
  assert.equal(await Message.countDocuments(), 1);
});

test('in production a missing Turnstile secret blocks contact submissions instead of silently skipping', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const res = await submitContact(contactBody());
    assert.equal(res.status, 403);
    assert.equal(await Message.countDocuments(), 0);
  } finally {
    process.env.NODE_ENV = previous;
  }
});

// ---------------------------------------------------------------------------
// Persist first, deliver via Resend
// ---------------------------------------------------------------------------

test('a valid submission is persisted and the admin notification is sent via Resend with visitor reply-to', async () => {
  setEmailEnv();
  fetchMock = mockFetch(resendSuccess('re_email_1'));

  const res = await submitContact(contactBody(), { Referer: 'http://localhost:5173/' });
  assert.equal(res.status, 201);
  assert.equal(res.body.ok, true);
  assert.match(res.body.id, /^[a-f0-9]{24}$/);
  assert.deepEqual(Object.keys(res.body).sort(), ['id', 'ok']);

  const message = await Message.findById(res.body.id);
  assert.ok(message);
  assert.equal(message.name, 'Ada Visitor');
  assert.equal(message.email, 'ada@example.test');
  assert.equal(message.status, 'new');
  assert.equal(message.read, false);
  assert.equal(message.emailStatus, 'sent');
  assert.equal(message.emailProvider, 'resend');
  assert.equal(message.providerMessageId, 're_email_1');
  assert.ok(message.emailSentAt instanceof Date);
  assert.equal(message.emailAttempts, 1);
  assert.equal(message.emailLastError, '');
  assert.ok(message.dedupeHash);

  assert.equal(fetchMock.calls.length, 1);
  const call = fetchMock.calls[0];
  assert.equal(call.url, 'https://api.resend.com/emails');
  assert.equal(call.options.method, 'POST');
  const headers = new Headers(call.options.headers);
  assert.equal(headers.get('authorization'), 'Bearer re_test_key_123456');
  assert.equal(headers.get('idempotency-key'), 'contact-admin:' + message.id);

  const email = parseEmailBody(call);
  assert.equal(email.from, 'Portfolio <hello@example.test>');
  assert.deepEqual(email.to, ['owner@example.test']);
  assert.equal(email.reply_to, 'ada@example.test');
  assert.equal(email.subject, 'New portfolio message from Ada Visitor: Project enquiry');
  assert.match(email.html, /Hello, I would like to talk about a backend project\./);
  assert.match(email.html, /http:\/\/localhost:5173\/admin\/dashboard\/inbox/);
  assert.match(email.text, /From: Ada Visitor <ada@example\.test>/);

  const deliveries = await EmailDelivery.find({ message: message._id });
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].type, 'admin_notification');
  assert.equal(deliveries[0].status, 'sent');
  assert.equal(deliveries[0].to, 'owner@example.test');
  assert.equal(deliveries[0].from, 'Portfolio <hello@example.test>');
  assert.equal(deliveries[0].replyTo, 'ada@example.test');
  assert.equal(deliveries[0].idempotencyKey, 'contact-admin:' + message.id);
  assert.equal(deliveries[0].providerMessageId, 're_email_1');
  assert.equal(deliveries[0].attempts, 1);

  const notes = await Notification.find({ type: 'contact_message' });
  assert.equal(notes.length, 1);
  assert.equal(notes[0].section, 'inbox');
  assert.equal(notes[0].data.messageId, message.id);

  const tracked = await AnalyticsEvent.findOne({ type: 'contact_submit' });
  assert.ok(tracked);
  assert.equal(tracked.path, '/contact');
  assert.ok(tracked.visitorId);
});

test('identical submissions inside the duplicate window are idempotent and send a single email', async () => {
  setEmailEnv();
  fetchMock = mockFetch(resendSuccess('re_dup_1'));

  const body = contactBody({ subject: 'Duplicate check', message: 'Exactly the same text.' });
  const first = await submitContact(body);
  assert.equal(first.status, 201);

  const second = await submitContact(body);
  assert.equal(second.status, 200);
  assert.deepEqual(second.body, { ok: true, duplicate: true });

  assert.equal(await Message.countDocuments(), 1);
  assert.equal(await EmailDelivery.countDocuments(), 1);
  assert.equal(fetchMock.calls.length, 1);
});

test('when the admin email is not configured the message is still saved and marked failed honestly', async () => {
  // No RESEND_* env: emailConfigured() is false.
  fetchMock = mockFetch(async () => {
    throw new Error('fetch must not be called without email configuration');
  });
  const res = await submitContact(contactBody());
  assert.equal(res.status, 201);
  const message = await Message.findById(res.body.id);
  assert.equal(message.emailStatus, 'failed');
  assert.match(message.emailLastError, /RESEND_API_KEY is not configured|EMAIL_FROM is not configured|ADMIN_NOTIFICATION_EMAIL is not configured/);
  assert.equal(fetchMock.calls.length, 0);
});

// ---------------------------------------------------------------------------
// Provider failure, retries, backoff, manual retry
// ---------------------------------------------------------------------------

test('provider failure keeps the message, schedules a backoff retry, and a due retry delivers it exactly once', async () => {
  setEmailEnv();
  let failing = true;
  fetchMock = mockFetch(async (entry) => {
    if (failing) return resendFailure('Provider is down', 503)(entry);
    return resendSuccess('re_recovered_1')(entry);
  });

  const res = await submitContact(contactBody({ subject: 'Retry me' }));
  assert.equal(res.status, 201, 'the visitor still gets a success response');
  const id = res.body.id;

  let message = await Message.findById(id);
  assert.equal(message.emailStatus, 'retrying');
  assert.equal(message.emailAttempts, 1);
  assert.match(message.emailLastError, /Provider is down/);
  assert.equal(message.providerMessageId, '');

  let delivery = await EmailDelivery.findOne({ message: id });
  assert.equal(delivery.status, 'retrying');
  assert.equal(delivery.attempts, 1);
  assert.equal(delivery.maxAttempts, 5);
  assert.match(delivery.lastError, /Provider is down/);
  const delay = delivery.nextAttemptAt.getTime() - Date.now();
  assert.ok(delay > 30000 && delay <= 65000, 'first retry should be about one minute later, got ' + delay);
  assert.equal(fetchMock.calls.length, 1);

  // Not due yet: the worker does nothing.
  const early = await processDueDeliveries();
  assert.equal(early.length, 0);
  assert.equal(fetchMock.calls.length, 1);

  // Make it due and let the provider recover.
  failing = false;
  await EmailDelivery.updateOne({ _id: delivery._id }, { $set: { nextAttemptAt: new Date(Date.now() - 1000) } });
  const processed = await processDueDeliveries();
  assert.equal(processed.length, 1);
  assert.equal(processed[0].status, 'sent');
  assert.equal(fetchMock.calls.length, 2);

  // The retry reused the same idempotency key so Resend can de-duplicate.
  const keys = fetchMock.calls.map((call) => new Headers(call.options.headers).get('idempotency-key'));
  assert.deepEqual(keys, ['contact-admin:' + id, 'contact-admin:' + id]);

  message = await Message.findById(id);
  assert.equal(message.emailStatus, 'sent');
  assert.equal(message.emailAttempts, 2);
  assert.equal(message.providerMessageId, 're_recovered_1');
  assert.equal(message.emailLastError, '');

  delivery = await EmailDelivery.findById(delivery._id);
  assert.equal(delivery.status, 'sent');
  assert.equal(delivery.attempts, 2);
  assert.equal(delivery.lastError, '');

  // Nothing left to do on the next tick.
  assert.equal((await processDueDeliveries()).length, 0);
  assert.equal(fetchMock.calls.length, 2);
});

test('retries stop at maxAttempts, notify the admin, and a manual retry can still deliver the email', async () => {
  setEmailEnv();
  let failing = true;
  fetchMock = mockFetch(async (entry) => {
    if (failing) return resendFailure('Mailbox provider outage', 500)(entry);
    return resendSuccess('re_manual_1')(entry);
  });

  const res = await submitContact(contactBody({ subject: 'Manual retry' }));
  const id = res.body.id;
  const delivery = await EmailDelivery.findOne({ message: id });
  assert.equal(delivery.attempts, 1);

  // Pretend four attempts already happened; the fifth is the last one allowed.
  await EmailDelivery.updateOne(
    { _id: delivery._id },
    { $set: { attempts: 4, status: 'retrying', nextAttemptAt: new Date(Date.now() - 1000) } }
  );

  const exhausted = await processDueDeliveries();
  assert.equal(exhausted.length, 1);
  assert.equal(exhausted[0].status, 'failed');
  assert.equal(exhausted[0].attempts, 5);

  const failedMessage = await Message.findById(id);
  assert.equal(failedMessage.emailStatus, 'failed');
  assert.equal(failedMessage.emailAttempts, 5);
  const failureNote = await Notification.findOne({ type: 'email_failed' });
  assert.ok(failureNote);
  assert.match(failureNote.body, /Mailbox provider outage/);

  // No automatic attempt is allowed past maxAttempts.
  assert.equal((await processDueDeliveries()).length, 0);
  assert.equal(await attemptDelivery(delivery._id), null);
  assert.equal(fetchMock.calls.length, 2);

  const session = await login(app);
  const retryUrl = `/api/messages/${id}/retry`;

  const anon = await request(app).post(retryUrl);
  assert.equal(anon.status, 401);
  const noCsrf = await session.auth(request(app).post(retryUrl), { csrf: false });
  assert.equal(noCsrf.status, 403);

  // Still failing: a manual attempt past maxAttempts fails again and returns 502 with the honest error.
  const stillFailing = await session.auth(request(app).post(retryUrl));
  assert.equal(stillFailing.status, 502);
  assert.match(stillFailing.body.error, /Mailbox provider outage/);
  assert.equal(stillFailing.body.message.emailStatus, 'failed');
  assert.equal(stillFailing.body.message.emailAttempts, 6);
  assert.equal(fetchMock.calls.length, 3);

  failing = false;
  const ok = await session.auth(request(app).post(retryUrl));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ok, true);
  assert.equal(ok.body.message.emailStatus, 'sent');
  assert.equal(ok.body.message.providerMessageId, 're_manual_1');
  assert.equal(fetchMock.calls.length, 4);

  const sentDelivery = await EmailDelivery.findById(delivery._id);
  assert.equal(sentDelivery.status, 'sent');
  assert.equal(sentDelivery.attempts, 7);
  const keys = fetchMock.calls.map((call) => new Headers(call.options.headers).get('idempotency-key'));
  assert.ok(keys.every((key) => key === 'contact-admin:' + id));

  const again = await session.auth(request(app).post(retryUrl));
  assert.equal(again.status, 409);
  assert.match(again.body.error, /already sent/i);
  assert.equal(fetchMock.calls.length, 4);
});

// ---------------------------------------------------------------------------
// Optional visitor acknowledgement
// ---------------------------------------------------------------------------

test('the visitor acknowledgement is only sent when enabled and never overwrites admin email state', async () => {
  setEmailEnv();
  const settings = await Settings.getSingleton();
  settings.acknowledgementsEnabled = true;
  await settings.save();

  fetchMock = mockFetch(async (entry) => {
    const body = parseEmailBody(entry);
    return resendSuccess(body.to[0] === 'owner@example.test' ? 're_admin_ok' : 're_ack_ok')(entry);
  });

  const res = await submitContact(
    contactBody({ name: 'Linus Visitor', email: 'linus@example.test', subject: 'Acknowledgement please' })
  );
  assert.equal(res.status, 201);
  const id = res.body.id;

  assert.equal(fetchMock.calls.length, 2);
  const adminEmail = parseEmailBody(fetchMock.calls[0]);
  const ackEmail = parseEmailBody(fetchMock.calls[1]);
  assert.deepEqual(adminEmail.to, ['owner@example.test']);
  assert.equal(ackEmail.to[0], 'linus@example.test');
  assert.equal(ackEmail.from, 'Portfolio <hello@example.test>');
  assert.equal(ackEmail.reply_to, 'reply@example.test');
  assert.match(ackEmail.subject, /Thanks for getting in touch/i);
  assert.match(ackEmail.text, /Hi Linus Visitor/);
  assert.match(ackEmail.text, /Acknowledgement please/);
  assert.equal(new Headers(fetchMock.calls[1].options.headers).get('idempotency-key'), 'contact-ack:' + id);

  const message = await Message.findById(id);
  assert.equal(message.emailStatus, 'sent');
  assert.equal(message.providerMessageId, 're_admin_ok');

  const ack = await EmailDelivery.findOne({ message: id, type: 'visitor_acknowledgement' });
  assert.equal(ack.status, 'sent');
  assert.equal(ack.to, 'linus@example.test');
  assert.equal(ack.replyTo, 'reply@example.test');
  assert.equal(ack.providerMessageId, 're_ack_ok');
});

test('by default no acknowledgement is sent to the visitor', async () => {
  setEmailEnv();
  fetchMock = mockFetch(resendSuccess('re_only_admin'));
  const res = await submitContact(contactBody());
  assert.equal(res.status, 201);
  assert.equal(fetchMock.calls.length, 1);
  assert.equal(await EmailDelivery.countDocuments({ type: 'visitor_acknowledgement' }), 0);
});

// ---------------------------------------------------------------------------
// Admin inbox
// ---------------------------------------------------------------------------

test('the admin inbox requires auth and supports search, filters, pagination and unread counts', async () => {
  const session = await login(app);
  const anon = await request(app).get('/api/messages');
  assert.equal(anon.status, 401);

  const old = await seedMessage({
    name: 'Older Sender',
    email: 'older@example.test',
    subject: 'Old note',
    message: 'First message',
    status: 'read',
    read: true,
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
  });
  const unread = await seedMessage({
    name: 'Zoe Unread',
    email: 'zoe@example.test',
    subject: 'Needle in subject',
    message: 'Second message about APIs',
    status: 'new',
    read: false,
    emailStatus: 'failed',
  });
  const archived = await seedMessage({
    name: 'Archived Person',
    email: 'archived@example.test',
    subject: 'Archived note',
    message: 'Contains needle too',
    status: 'archived',
    read: true,
    emailStatus: 'sent',
  });

  const all = await session.auth(request(app).get('/api/messages'), { csrf: false });
  assert.equal(all.status, 200);
  assert.equal(all.body.total, 3);
  assert.equal(all.body.pages, 1);
  assert.equal(all.body.unread, 1, 'archived messages do not count as unread');
  assert.equal(all.body.items.length, 3);
  // Newest first (seeded in ascending createdAt order).
  assert.deepEqual(all.body.items.map((item) => item.id), [archived.id, unread.id, old.id]);

  const unreadOnly = await session.auth(request(app).get('/api/messages?status=unread'), { csrf: false });
  assert.equal(unreadOnly.body.total, 1);
  assert.equal(unreadOnly.body.items[0].id, unread.id);

  const archivedOnly = await session.auth(request(app).get('/api/messages?status=archived'), { csrf: false });
  assert.equal(archivedOnly.body.total, 1);
  assert.equal(archivedOnly.body.items[0].id, archived.id);

  const search = await session.auth(request(app).get('/api/messages?q=NEEDLE'), { csrf: false });
  assert.equal(search.body.total, 2);

  const byEmailStatus = await session.auth(request(app).get('/api/messages?emailStatus=failed'), { csrf: false });
  assert.equal(byEmailStatus.body.total, 1);
  assert.equal(byEmailStatus.body.items[0].id, unread.id);

  const page2 = await session.auth(request(app).get('/api/messages?limit=2&page=2'), { csrf: false });
  assert.equal(page2.body.items.length, 1);
  assert.equal(page2.body.pages, 2);
  assert.equal(page2.body.page, 2);
  assert.equal(page2.body.items[0].id, old.id);

  const regexInjection = await session.auth(request(app).get('/api/messages?q=.*'), { csrf: false });
  assert.equal(regexInjection.status, 200);
  assert.equal(regexInjection.body.total, 0, 'search text is escaped, not treated as a regular expression');

  const count = await session.auth(request(app).get('/api/messages/unread-count'), { csrf: false });
  assert.equal(count.body.unread, 1);
});

test('contact messages and appointments are stored and listed separately', async () => {
  const session = await login(app);
  const message = await seedMessage({ name: 'Contact Person', subject: 'Just a message' });
  await Appointment.create({
    calBookingUid: 'cal-separate-1',
    attendeeName: 'Appointment Person',
    attendeeEmail: 'booking@example.test',
    eventTitle: 'Intro call',
    startTime: new Date(Date.now() + 86400000),
    endTime: new Date(Date.now() + 86400000 + 1800000),
    status: 'scheduled',
  });

  const inbox = await session.auth(request(app).get('/api/messages?q=Appointment'), { csrf: false });
  assert.equal(inbox.body.total, 0);
  const inboxAll = await session.auth(request(app).get('/api/messages'), { csrf: false });
  assert.equal(inboxAll.body.total, 1);
  assert.equal(inboxAll.body.items[0].id, message.id);

  const appointments = await session.auth(request(app).get('/api/appointments'), { csrf: false });
  assert.equal(appointments.body.total, 1);
  assert.equal(appointments.body.items[0].attendeeName, 'Appointment Person');
  const appointmentMessages = await Message.find({ name: /Appointment Person/ });
  assert.equal(appointmentMessages.length, 0);
});

test('messages can be marked read/unread, archived, restored and deleted with CSRF protection', async () => {
  const session = await login(app);
  const message = await seedMessage({ name: 'Action Target' });
  const url = '/api/messages/' + message.id;

  const noCsrf = await session.auth(request(app).patch(url), { csrf: false }).send({ read: true });
  assert.equal(noCsrf.status, 403);

  const read = await session.auth(request(app).patch(url)).send({ read: true });
  assert.equal(read.status, 200);
  assert.equal(read.body.read, true);
  assert.equal(read.body.status, 'read');
  assert.ok(read.body.readAt);

  const unread = await session.auth(request(app).post(url + '/read')).send({ read: false });
  assert.equal(unread.status, 200);
  assert.equal(unread.body.read, false);
  assert.equal(unread.body.status, 'new');
  assert.equal(unread.body.readAt, null);

  const archived = await session.auth(request(app).post(url + '/archive')).send({});
  assert.equal(archived.status, 200);
  assert.equal(archived.body.status, 'archived');
  assert.equal(archived.body.read, true);
  assert.ok(archived.body.archivedAt);
  const unreadCount = await session.auth(request(app).get('/api/messages/unread-count'), { csrf: false });
  assert.equal(unreadCount.body.unread, 0);

  const restored = await session.auth(request(app).post(url + '/archive')).send({ archived: false });
  assert.equal(restored.status, 200);
  assert.equal(restored.body.status, 'read');
  assert.equal(restored.body.archivedAt, null);

  const nothing = await session.auth(request(app).patch(url)).send({});
  assert.equal(nothing.status, 400);
  const invalidStatus = await session.auth(request(app).patch(url)).send({ status: 'deleted' });
  assert.equal(invalidStatus.status, 400);
  const invalidId = await session.auth(request(app).patch('/api/messages/not-an-id')).send({ read: true });
  assert.equal(invalidId.status, 400);
  const missing = await session.auth(request(app).patch('/api/messages/64b7f0c2a1b2c3d4e5f60718')).send({ read: true });
  assert.equal(missing.status, 404);

  await EmailDelivery.create({
    type: 'admin_notification',
    message: message._id,
    to: 'owner@example.test',
    from: 'hello@example.test',
    subject: 'Test',
    html: '<p>Test</p>',
    idempotencyKey: 'delete-me:' + message.id,
  });

  const deleteNoCsrf = await session.auth(request(app).delete(url), { csrf: false });
  assert.equal(deleteNoCsrf.status, 403);
  const removed = await session.auth(request(app).delete(url));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.ok, true);
  assert.equal(await Message.findById(message.id), null);
  assert.equal(await EmailDelivery.countDocuments({ message: message._id }), 0);
  const removedAgain = await session.auth(request(app).delete(url));
  assert.equal(removedAgain.status, 404);
});

test('admin replies go to the visitor from the verified sender and are idempotent for identical bodies', async () => {
  setEmailEnv();
  fetchMock = mockFetch(async (entry) => {
    const body = parseEmailBody(entry);
    return resendSuccess('re_reply_' + fetchMock.calls.length)(entry).then((r) => {
      assert.deepEqual(body.to, ['grace@example.test']);
      return r;
    });
  });

  const session = await login(app);
  const message = await seedMessage({ subject: 'Original topic' });
  const url = '/api/messages/' + message.id + '/reply';

  const noCsrf = await session.auth(request(app).post(url), { csrf: false }).send({ body: 'Hello Grace' });
  assert.equal(noCsrf.status, 403);
  const empty = await session.auth(request(app).post(url)).send({ body: '   ' });
  assert.equal(empty.status, 400);
  const invalidId = await session.auth(request(app).post('/api/messages/nope/reply')).send({ body: 'Hello' });
  assert.equal(invalidId.status, 400);
  const missing = await session.auth(request(app).post('/api/messages/64b7f0c2a1b2c3d4e5f60718/reply')).send({ body: 'Hello' });
  assert.equal(missing.status, 404);

  const body = 'Hi Grace, thanks for reaching out. I will send details shortly.';
  const sent = await session.auth(request(app).post(url)).send({ body });
  assert.equal(sent.status, 200);
  assert.equal(sent.body.ok, true);
  assert.equal(sent.body.message.replyCount, 1);
  assert.ok(sent.body.message.repliedAt);

  assert.equal(fetchMock.calls.length, 1);
  const call = fetchMock.calls[0];
  const headers = new Headers(call.options.headers);
  assert.match(headers.get('idempotency-key'), /^reply:/);
  const email = parseEmailBody(call);
  assert.equal(email.from, 'Portfolio <hello@example.test>');
  assert.deepEqual(email.to, ['grace@example.test']);
  assert.equal(email.reply_to, 'reply@example.test');
  assert.equal(email.subject, 'Re: Original topic');
  assert.match(email.html, /Hi Grace, thanks for reaching out/);
  assert.match(email.html, /Seeded body for inbox tests\./);
  assert.match(email.text, /Your original message|--- Your original message ---/);

  const delivery = await EmailDelivery.findOne({ message: message._id, type: 'reply' });
  assert.equal(delivery.status, 'sent');
  assert.ok(delivery.subject);
  assert.equal(delivery.replyTo, 'reply@example.test');

  // Double click / client retry with the same body: no second email, no inflated count.
  const repeat = await session.auth(request(app).post(url)).send({ body });
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.message.replyCount, 1);
  assert.equal(fetchMock.calls.length, 1);
  assert.equal(await EmailDelivery.countDocuments({ message: message._id, type: 'reply' }), 1);

  // A different reply body is a genuinely new reply.
  const second = await session.auth(request(app).post(url)).send({ body: 'Following up with the details.' });
  assert.equal(second.status, 200);
  assert.equal(second.body.message.replyCount, 2);
  assert.equal(fetchMock.calls.length, 2);
  assert.equal(await EmailDelivery.countDocuments({ message: message._id, type: 'reply' }), 2);
});

test('a failed reply returns 502 with an honest error and can be retried', async () => {
  setEmailEnv();
  let failing = true;
  fetchMock = mockFetch(async (entry) => {
    if (failing) return resendFailure('Reply provider unavailable', 500)(entry);
    return resendSuccess('re_reply_ok')(entry);
  });

  const session = await login(app);
  const message = await seedMessage({ name: 'Retry Reply', email: 'retry@example.test' });
  const url = '/api/messages/' + message.id + '/reply';

  const failed = await session.auth(request(app).post(url)).send({ body: 'First attempt' });
  assert.equal(failed.status, 502);
  assert.match(failed.body.error, /Reply provider unavailable/);
  const unchanged = await Message.findById(message._id);
  assert.equal(unchanged.replyCount, 0);
  assert.equal(unchanged.repliedAt, undefined);

  failing = false;
  const retried = await session.auth(request(app).post(url)).send({ body: 'First attempt' });
  assert.equal(retried.status, 200);
  assert.equal(retried.body.message.replyCount, 1);
  assert.equal(fetchMock.calls.length, 2);
  const keys = fetchMock.calls.map((call) => new Headers(call.options.headers).get('idempotency-key'));
  assert.equal(keys[0], keys[1], 'manual retry reuses the same reply idempotency key');
});
