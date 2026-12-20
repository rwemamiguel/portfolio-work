import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import { startDb, stopDb, resetDb, clearIntegrationEnv } from './helpers.js';
import app from '../src/app.js';
import Message from '../src/models/Message.js';
import EmailDelivery from '../src/models/EmailDelivery.js';
import WebhookEvent from '../src/models/WebhookEvent.js';
import Notification from '../src/models/Notification.js';

const SECRET = 'whsec_' + crypto.randomBytes(24).toString('base64');

before(async () => {
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  process.env.RESEND_WEBHOOK_SECRET = SECRET;
  await resetDb();
});

afterEach(() => {
  clearIntegrationEnv();
});

function signSvix(id, timestamp, raw, secret = SECRET) {
  const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
  const signature = crypto.createHmac('sha256', key).update(id + '.' + timestamp + '.' + raw).digest('base64');
  return 'v1,' + signature;
}

let counter = 0;

function sendResend(body, options = {}) {
  const raw = options.raw !== undefined ? options.raw : JSON.stringify(body);
  counter += 1;
  const id = options.id || 'msg_test_' + counter;
  const timestamp = options.timestamp !== undefined ? options.timestamp : Math.floor(Date.now() / 1000);
  const signature =
    options.signature !== undefined ? options.signature : signSvix(id, timestamp, raw, options.secret || SECRET);
  let req = request(app)
    .post('/api/webhooks/resend')
    .set('Content-Type', 'application/json')
    .set('svix-id', id)
    .set('svix-timestamp', String(timestamp));
  if (signature !== null) req = req.set('svix-signature', signature);
  return req.send(raw);
}

async function seedDelivery({
  providerMessageId = 're_msg_1',
  type = 'admin_notification',
  deliveryStatus = 'sent',
  messageEmailStatus = 'sent',
} = {}) {
  const message = await Message.create({
    name: 'Ada Visitor',
    email: 'ada@example.test',
    subject: 'Hello',
    message: 'A stored contact message.',
    emailStatus: messageEmailStatus,
    providerMessageId,
    emailSentAt: new Date(),
    emailAttempts: 1,
  });
  const delivery = await EmailDelivery.create({
    type,
    message: message._id,
    to: type === 'reply' ? 'ada@example.test' : 'owner@example.test',
    from: 'Portfolio <hello@example.test>',
    subject: 'New portfolio message from Ada Visitor',
    html: '<p>Hello</p>',
    idempotencyKey: type + ':' + message._id,
    providerMessageId,
    status: deliveryStatus,
    attempts: 1,
    sentAt: deliveryStatus === 'sent' ? new Date() : undefined,
  });
  return { message, delivery };
}

// ---------------------------------------------------------------------------

test('the Resend webhook answers 503 when no signing secret is configured', async () => {
  delete process.env.RESEND_WEBHOOK_SECRET;
  const res = await sendResend({ type: 'email.delivered', data: { email_id: 're_x' } });
  assert.equal(res.status, 503);
  assert.match(res.body.error, /not configured/i);
});

test('missing, forged or stale signatures are rejected before anything is stored', async () => {
  const { delivery } = await seedDelivery();

  const noHeaders = await request(app)
    .post('/api/webhooks/resend')
    .set('Content-Type', 'application/json')
    .send(JSON.stringify({ type: 'email.delivered', data: { email_id: 're_msg_1' } }));
  assert.equal(noHeaders.status, 401);
  assert.match(noHeaders.body.error, /Missing webhook signature headers/i);

  const body = { type: 'email.delivered', data: { email_id: 're_msg_1' } };
  const noSignature = await sendResend(body, { signature: null });
  assert.equal(noSignature.status, 401);
  assert.equal(noSignature.body.error, 'Missing webhook signature headers.');

  const wrongSecret = await sendResend(body, { secret: 'whsec_' + crypto.randomBytes(24).toString('base64') });
  assert.equal(wrongSecret.status, 401);

  // Signature made for a different payload must not verify.
  const otherRaw = JSON.stringify({ type: 'email.delivered', data: { email_id: 're_someone_else' } });
  const timestamp = Math.floor(Date.now() / 1000);
  const id = 'msg_swapped';
  const forged = await sendResend(body, { id, timestamp, signature: signSvix(id, timestamp, otherRaw) });
  assert.equal(forged.status, 401);

  // Correctly signed but far outside the Svix timestamp tolerance window.
  const staleTimestamp = Math.floor(Date.now() / 1000) - 3600;
  const stale = await sendResend(body, { id: 'msg_stale', timestamp: staleTimestamp });
  assert.equal(stale.status, 401);

  const garbage = await sendResend(body, { signature: 'not-a-signature' });
  assert.equal(garbage.status, 401);

  assert.equal(await WebhookEvent.countDocuments(), 0);
  const unchanged = await EmailDelivery.findById(delivery._id);
  assert.equal(unchanged.status, 'sent');
});

test('email.delivered updates the delivery and message and is idempotent per svix-id', async () => {
  const { message, delivery } = await seedDelivery({ deliveryStatus: 'sent' });
  const event = {
    type: 'email.delivered',
    created_at: new Date().toISOString(),
    data: { email_id: 're_msg_1', to: ['owner@example.test'], from: 'Portfolio <hello@example.test>' },
  };

  const res = await sendResend(event, { id: 'msg_delivered_1' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { received: true });

  const updated = await EmailDelivery.findById(delivery._id);
  assert.equal(updated.status, 'delivered');
  assert.ok(updated.deliveredAt instanceof Date);
  assert.equal(updated.lastError, '');

  const freshMessage = await Message.findById(message._id);
  assert.equal(freshMessage.emailStatus, 'delivered');
  assert.equal(freshMessage.providerMessageId, 're_msg_1');
  assert.ok(freshMessage.emailSentAt instanceof Date);
  assert.equal(freshMessage.emailLastError, '');

  const record = await WebhookEvent.findOne({ provider: 'resend' });
  assert.equal(record.eventKey, 'msg_delivered_1');
  assert.equal(record.eventType, 'email.delivered');
  assert.equal(record.status, 'processed');
  assert.ok(record.processedAt instanceof Date);

  const duplicate = await sendResend(event, { id: 'msg_delivered_1' });
  assert.equal(duplicate.status, 200);
  assert.deepEqual(duplicate.body, { received: true, duplicate: true });
  assert.equal(await WebhookEvent.countDocuments({ provider: 'resend' }), 1);
});

test('email.sent records the send time and provider id on both documents', async () => {
  const { message, delivery } = await seedDelivery({
    providerMessageId: 're_msg_sent',
    deliveryStatus: 'pending',
    messageEmailStatus: 'pending',
  });
  await EmailDelivery.updateOne({ _id: delivery._id }, { $unset: { sentAt: 1 } });
  await Message.updateOne({ _id: message._id }, { $unset: { emailSentAt: 1 }, $set: { providerMessageId: '' } });

  const res = await sendResend({ type: 'email.sent', data: { email_id: 're_msg_sent' } });
  assert.equal(res.status, 200);

  const updated = await EmailDelivery.findById(delivery._id);
  assert.equal(updated.status, 'sent');
  assert.ok(updated.sentAt instanceof Date);
  const freshMessage = await Message.findById(message._id);
  assert.equal(freshMessage.emailStatus, 'sent');
  assert.equal(freshMessage.providerMessageId, 're_msg_sent');
  assert.ok(freshMessage.emailSentAt instanceof Date);
});

test('email.bounced marks the delivery and message bounced and notifies the admin', async () => {
  const { message, delivery } = await seedDelivery({ providerMessageId: 're_msg_bounce' });
  const res = await sendResend(
    {
      type: 'email.bounced',
      data: { email_id: 're_msg_bounce', bounce: { message: 'Mailbox does not exist', subType: 'MailboxNotFound' } },
    },
    { id: 'msg_bounce_1' }
  );
  assert.equal(res.status, 200);

  const updated = await EmailDelivery.findById(delivery._id);
  assert.equal(updated.status, 'bounced');
  assert.ok(updated.bouncedAt instanceof Date);
  assert.equal(updated.lastError, 'Mailbox does not exist');

  const freshMessage = await Message.findById(message._id);
  assert.equal(freshMessage.emailStatus, 'bounced');
  assert.equal(freshMessage.emailLastError, 'Mailbox does not exist');

  const note = await Notification.findOne({ type: 'email_bounced' });
  assert.ok(note);
  assert.equal(note.section, 'inbox');
  assert.match(note.title, /Email bounced: owner@example\.test/);
  assert.match(note.body, /Mailbox does not exist/);
  assert.equal(note.data.deliveryId, String(delivery._id));
  assert.equal(note.data.messageId, String(message._id));
});

test('email.complained and email.failed are recorded with honest statuses and notifications', async () => {
  const setup = await seedDelivery({ providerMessageId: 're_msg_bad' });

  const complained = await sendResend(
    { type: 'email.complained', data: { email_id: 're_msg_bad' } },
    { id: 'msg_complaint_1' }
  );
  assert.equal(complained.status, 200);
  let updated = await EmailDelivery.findById(setup.delivery._id);
  assert.equal(updated.status, 'complained');
  assert.match(updated.lastError, /marked the email as spam/i);
  let note = await Notification.findOne({ type: 'email_bounced' });
  assert.ok(note);
  assert.match(note.title, /Email marked as spam/);

  const failed = await sendResend(
    { type: 'email.failed', data: { email_id: 're_msg_bad', failed: { reason: 'Suppressed recipient' } } },
    { id: 'msg_failed_1' }
  );
  assert.equal(failed.status, 200);
  updated = await EmailDelivery.findById(setup.delivery._id);
  assert.equal(updated.status, 'failed');
  assert.equal(updated.lastError, 'Suppressed recipient');
  const freshMessage = await Message.findById(setup.message._id);
  assert.equal(freshMessage.emailStatus, 'failed');
  assert.equal(freshMessage.emailLastError, 'Suppressed recipient');
  note = await Notification.findOne({ type: 'email_failed' });
  assert.ok(note);
  assert.match(note.title, /Email failed: owner@example\.test/);
  assert.match(note.body, /Suppressed recipient/);
});

test('informational or incomplete events are acknowledged and ignored without changing anything', async () => {
  const { delivery } = await seedDelivery({ providerMessageId: 're_msg_info' });

  const delayed = await sendResend(
    { type: 'email.delivery_delayed', data: { email_id: 're_msg_info' } },
    { id: 'msg_delayed_1' }
  );
  assert.equal(delayed.status, 200);
  assert.deepEqual(delayed.body, { received: true, ignored: true });

  const noEmailId = await sendResend({ type: 'email.delivered', data: {} }, { id: 'msg_no_email_1' });
  assert.equal(noEmailId.status, 200);
  assert.deepEqual(noEmailId.body, { received: true, ignored: true });

  const unchanged = await EmailDelivery.findById(delivery._id);
  assert.equal(unchanged.status, 'sent');
  assert.equal(await Notification.countDocuments(), 0);
  assert.equal(await WebhookEvent.countDocuments({ status: 'processed' }), 2);
});

test('an event for an unknown email id returns 404 and is reprocessed when the same svix-id is redelivered', async () => {
  const event = { type: 'email.delivered', data: { email_id: 're_msg_late' } };
  const id = 'msg_late_1';

  const missing = await sendResend(event, { id });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, 'Unknown delivery.');
  let record = await WebhookEvent.findOne({ provider: 'resend', eventKey: id });
  assert.equal(record.status, 'failed');
  assert.match(record.error, /Unknown email id: re_msg_late/);

  // The delivery row now exists (it raced our send call). Same event id, same payload.
  const { delivery } = await seedDelivery({ providerMessageId: 're_msg_late', deliveryStatus: 'sent' });
  const retried = await sendResend(event, { id });
  assert.equal(retried.status, 200);
  assert.deepEqual(retried.body, { received: true });
  record = await WebhookEvent.findOne({ provider: 'resend', eventKey: id });
  assert.equal(record.status, 'processed');
  assert.equal(record.attempts, 2);
  assert.equal((await EmailDelivery.findById(delivery._id)).status, 'delivered');
});

test('delivery events for a reply update the reply delivery without rewriting the contact message email status', async () => {
  const { message, delivery } = await seedDelivery({
    providerMessageId: 're_reply_77',
    type: 'reply',
    deliveryStatus: 'sent',
    messageEmailStatus: 'sent',
  });
  const res = await sendResend({ type: 'email.bounced', data: { email_id: 're_reply_77', bounce: { message: 'Blocked' } } }, { id: 'msg_reply_bounce' });
  assert.equal(res.status, 200);

  const updated = await EmailDelivery.findById(delivery._id);
  assert.equal(updated.status, 'bounced');
  assert.equal(updated.lastError, 'Blocked');

  const freshMessage = await Message.findById(message._id);
  assert.equal(freshMessage.emailStatus, 'sent', 'message.emailStatus describes the admin notification only');
  assert.equal(freshMessage.replyCount, 0);
});
