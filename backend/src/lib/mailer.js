import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import EmailDelivery from '../models/EmailDelivery.js';
import Message from '../models/Message.js';
import {
  emailProvider,
  emailConfigError,
  replyConfigError,
  emailConfigured,
  smtpPort,
  smtpSecure,
  smtpRequireTls,
} from '../config/email.js';
import { createNotification } from './notifications.js';
import { emitToAdmins } from './realtime.js';
import logger from './logger.js';

export { emailConfigError, replyConfigError, emailConfigured };

const BACKOFF_MINUTES = [1, 5, 15, 60, 240];
const SEND_TIMEOUT_MS = 10000;

let resendClient = null;
let resendClientKey = null;
let smtpTransport = null;
let smtpTransportKey = null;

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!resendClient || resendClientKey !== key) {
    resendClient = new Resend(key);
    resendClientKey = key;
  }
  return resendClient;
}

function getSmtpTransport() {
  const port = smtpPort();
  const secure = smtpSecure(port);
  const requireTLS = smtpRequireTls(secure);
  const key = JSON.stringify({
    host: process.env.SMTP_HOST,
    port,
    secure,
    requireTLS,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  });
  if (!smtpTransport || smtpTransportKey !== key) {
    if (smtpTransport && typeof smtpTransport.close === 'function') {
      try {
        smtpTransport.close();
      } catch (err) {
        /* transport already closed */
      }
    }
    smtpTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      requireTLS,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      connectionTimeout: SEND_TIMEOUT_MS,
      greetingTimeout: SEND_TIMEOUT_MS,
      socketTimeout: SEND_TIMEOUT_MS,
    });
    smtpTransportKey = key;
  }
  return smtpTransport;
}

function appUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');
}

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title, content) {
  return [
    '<!doctype html><html><body style="margin:0;padding:24px;background:#08090C;font-family:Inter,Segoe UI,Arial,sans-serif;color:#E4E4E7;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#111216;border:1px solid #27272A;border-radius:8px;overflow:hidden;">',
    '<tr><td style="background:#C6F432;padding:18px 24px;color:#08090C;font-size:15px;font-weight:600;letter-spacing:0.02em;">Portfolio notifications</td></tr>',
    '<tr><td style="padding:24px;">',
    '<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#FFFFFF;">' + escapeHtml(title) + '</h1>',
    content,
    '</td></tr>',
    '<tr><td style="padding:14px 24px;background:#0C0D10;color:#A1A1AA;font-size:12px;border-top:1px solid #27272A;">Sent automatically by your portfolio contact system.</td></tr>',
    '</table></body></html>',
  ].join('');
}

function paragraph(text) {
  return '<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#E4E4E7;">' + escapeHtml(text).replace(/\n/g, '<br />') + '</p>';
}

function detailRow(label, value) {
  return (
    '<tr><td style="padding:6px 0;font-size:12px;color:#A1A1AA;width:120px;vertical-align:top;">' +
    escapeHtml(label) +
    '</td><td style="padding:6px 0;font-size:14px;color:#E4E4E7;">' +
    escapeHtml(value) +
    '</td></tr>'
  );
}

// Subjects must stay on one line: strip control characters/newlines before handing them
// to an email provider.
function subjectLine(value) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildAdminNotification(message) {
  const subject = subjectLine('New portfolio message from ' + message.name + (message.subject ? ': ' + message.subject : ''));
  const preview = message.message.length > 400 ? message.message.slice(0, 400) + '...' : message.message;
  const inboxUrl = appUrl() + '/admin/dashboard/inbox';
  const html = layout(
    'New contact message',
    [
      '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:16px;">',
      detailRow('From', message.name),
      detailRow('Email', message.email),
      detailRow('Subject', message.subject || '(no subject)'),
      detailRow('Received', new Date(message.createdAt || Date.now()).toUTCString()),
      '</table>',
      '<div style="padding:14px 16px;background:#14170D;border-left:3px solid #C6F432;border-radius:4px;margin:0 0 20px;">',
      paragraph(preview),
      '</div>',
      '<a href="' + escapeHtml(inboxUrl) + '" style="display:inline-block;background:#C6F432;color:#08090C;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:6px;">Open the inbox</a>',
      '<p style="margin:18px 0 0;font-size:12px;color:#A1A1AA;">Reply to this email to answer ' + escapeHtml(message.name) + ' directly.</p>',
    ].join('')
  );
  const text = [
    'New portfolio message',
    'From: ' + message.name + ' <' + message.email + '>',
    'Subject: ' + (message.subject || '(no subject)'),
    'Received: ' + new Date(message.createdAt || Date.now()).toUTCString(),
    '',
    message.message,
    '',
    'Open the inbox: ' + inboxUrl,
  ].join('\n');
  return { subject, html, text };
}

export function buildVisitorAcknowledgement(message) {
  const subject = 'Thanks for getting in touch';
  const html = layout(
    'Message received',
    [
      paragraph('Hi ' + message.name + ','),
      paragraph('Thanks for reaching out. Your message has been received and I will reply to this email address (' + message.email + ').'),
      '<div style="padding:14px 16px;background:#14170D;border-left:3px solid #C6F432;border-radius:4px;margin:0 0 12px;">' +
        '<p style="margin:0 0 6px;font-size:12px;color:#A1A1AA;">Your message' +
        (message.subject ? ' &middot; ' + escapeHtml(message.subject) : '') +
        '</p>' +
        '<p style="margin:0;font-size:14px;line-height:1.6;color:#E4E4E7;white-space:pre-wrap;">' +
        escapeHtml(message.message) +
        '</p></div>',
      '<p style="margin:0;font-size:12px;color:#A1A1AA;">This is an automatic acknowledgement. You do not need to reply to it.</p>',
    ].join('')
  );
  const text = [
    'Hi ' + message.name + ',',
    '',
    'Thanks for reaching out. Your message has been received and I will reply to this email address (' + message.email + ').',
    '',
    message.subject ? 'Subject: ' + message.subject : '',
    message.message,
    '',
    'This is an automatic acknowledgement.',
  ]
    .filter(Boolean)
    .join('\n');
  return { subject, html, text };
}

export function buildReply(message, body) {
  const subject = subjectLine(message.subject ? 'Re: ' + message.subject : 'Re: your message');
  const html = layout(
    'Reply from ' + (process.env.ADMIN_NOTIFICATION_EMAIL || 'the site owner'),
    [
      paragraph('Hi ' + message.name + ','),
      '<div style="font-size:14px;line-height:1.7;color:#E4E4E7;white-space:pre-wrap;margin-bottom:18px;">' + escapeHtml(body) + '</div>',
      '<div style="padding:12px 14px;background:#14170D;border-left:3px solid #C6F432;border-radius:4px;color:#A1A1AA;font-size:13px;line-height:1.6;">' +
        '<strong style="color:#FFFFFF;">Your original message:</strong><br />' +
        escapeHtml(message.message) +
        '</div>',
    ].join('')
  );
  const text = ['Hi ' + message.name + ',', '', body, '', '--- Your original message ---', message.message].join('\n');
  return { subject, html, text };
}

export async function createDelivery(input) {
  try {
    return await EmailDelivery.create(input);
  } catch (err) {
    if (err && err.code === 11000) return EmailDelivery.findOne({ idempotencyKey: input.idempotencyKey });
    throw err;
  }
}

function backoffMs(attempts) {
  const index = Math.min(Math.max(attempts - 1, 0), BACKOFF_MINUTES.length - 1);
  return BACKOFF_MINUTES[index] * 60 * 1000;
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise(function (_, reject) {
    timer = setTimeout(function () {
      reject(new Error('The email provider did not respond in time.'));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(function () {
    clearTimeout(timer);
  });
}

async function sendViaResend(delivery) {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured.');
  const payload = {
    from: delivery.from,
    to: [delivery.to],
    subject: delivery.subject,
    html: delivery.html,
    text: delivery.text || undefined,
  };
  if (delivery.replyTo) payload.replyTo = delivery.replyTo;

  let result;
  try {
    result = await withTimeout(resend.emails.send(payload, { idempotencyKey: delivery.idempotencyKey }), SEND_TIMEOUT_MS);
  } catch (err) {
    throw new Error(err && err.message ? err.message : 'The email provider could not be reached.');
  }
  if (result && result.error) {
    const error = result.error;
    throw new Error(error.message || error.name || 'The email provider rejected the message.');
  }
  const id = result && result.data && result.data.id;
  if (!id) throw new Error('The email provider returned no message id.');
  return id;
}

function senderDomain(from) {
  const match = String(from || '').match(/@([A-Za-z0-9.-]+)[>\s]*$/);
  if (!match) return 'portfolio.local';
  const domain = match[1].toLowerCase().replace(/[^a-z0-9.-]/g, '');
  return domain || 'portfolio.local';
}

// Stable per-delivery Message-ID so an SMTP retry after an uncertain timeout carries the
// same identifier, helping receiving servers de-duplicate without provider idempotency keys.
function smtpMessageId(delivery) {
  const seed = delivery.idempotencyKey || String(delivery._id);
  const hash = crypto.createHash('sha256').update(seed).digest('hex').slice(0, 32);
  return '<' + hash + '@' + senderDomain(delivery.from) + '>';
}

async function sendViaSmtp(delivery) {
  const transport = getSmtpTransport();
  const payload = {
    from: delivery.from,
    to: delivery.to,
    subject: delivery.subject,
    html: delivery.html,
    text: delivery.text || undefined,
    messageId: smtpMessageId(delivery),
  };
  if (delivery.replyTo) payload.replyTo = delivery.replyTo;

  let info;
  try {
    info = await withTimeout(transport.sendMail(payload), SEND_TIMEOUT_MS);
  } catch (err) {
    throw new Error(err && err.message ? err.message : 'The email provider could not be reached.');
  }
  if (info && Array.isArray(info.rejected) && info.rejected.length > 0) {
    throw new Error('The email provider rejected the recipient: ' + info.rejected.join(', '));
  }
  if (info && Array.isArray(info.accepted) && info.accepted.length === 0) {
    throw new Error('The email provider did not accept the message.');
  }
  const id = info && info.messageId;
  if (!id) throw new Error('The email provider returned no message id.');
  return id;
}

async function updateMessageForDelivery(delivery, fields) {
  if (!delivery.message) return;
  if (delivery.type !== 'admin_notification' && delivery.type !== 'reply') return;
  const update = {};
  if (delivery.type === 'admin_notification') update.$set = fields;
  if (delivery.type === 'reply') {
    update.$set = {};
    if (fields.emailStatus === 'sent') {
      update.$set.repliedAt = new Date();
      update.$inc = { replyCount: 1 };
    }
  }
  if (!update.$set || Object.keys(update.$set).length === 0) return;
  try {
    const message = await Message.findByIdAndUpdate(delivery.message, update, { returnDocument: 'after' });
    if (message) emitToAdmins('inbox:update', { id: message.id, ...update.$set });
  } catch (err) {
    logger.error('Failed to update message delivery state', { error: err.message, deliveryId: String(delivery._id) });
  }
}

function refreshDeliveryEnvelope(delivery) {
  // Retry may happen after the operator fixes email env. Refresh sender/recipient
  // placeholders saved when a job was first queued so the retry uses current settings.
  if (process.env.EMAIL_FROM) delivery.from = process.env.EMAIL_FROM;
  if (delivery.type === 'admin_notification' && process.env.ADMIN_NOTIFICATION_EMAIL) {
    delivery.to = process.env.ADMIN_NOTIFICATION_EMAIL;
  }
  if (delivery.type === 'visitor_acknowledgement' || delivery.type === 'reply') {
    const replyTo = process.env.EMAIL_REPLY_TO || process.env.ADMIN_NOTIFICATION_EMAIL || '';
    if (replyTo) delivery.replyTo = replyTo;
  }
}

async function markFailure(delivery, errorMessage, { retryable = true, provider = emailProvider() } = {}) {
  const exhausted = !retryable || delivery.attempts >= delivery.maxAttempts;
  const status = exhausted ? 'failed' : 'retrying';
  const nextAttemptAt = exhausted ? null : new Date(Date.now() + backoffMs(delivery.attempts));
  const updated = await EmailDelivery.findByIdAndUpdate(
    delivery._id,
    {
      $set: {
        status,
        provider,
        from: delivery.from,
        to: delivery.to,
        replyTo: delivery.replyTo || '',
        lastError: String(errorMessage).slice(0, 500),
        nextAttemptAt,
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  );

  if (delivery.type === 'admin_notification' || delivery.type === 'reply') {
    await updateMessageForDelivery(delivery, {
      emailStatus: status,
      emailProvider: provider,
      emailLastError: String(errorMessage).slice(0, 500),
      emailAttempts: delivery.attempts,
      emailLastAttemptAt: new Date(),
    });
  }

  if (exhausted) {
    logger.warn('Email delivery failed permanently', {
      deliveryId: String(delivery._id),
      type: delivery.type,
      attempts: delivery.attempts,
      error: String(errorMessage).slice(0, 200),
    });
    await createNotification({
      type: 'email_failed',
      title: delivery.type === 'reply' ? 'Email reply could not be sent' : 'Email notification could not be sent',
      body: 'Delivery to ' + delivery.to + ' failed: ' + String(errorMessage).slice(0, 200),
      section: delivery.type === 'reply' ? 'inbox' : 'inbox',
      data: { deliveryId: String(delivery._id), messageId: delivery.message ? String(delivery.message) : null },
      dedupeKey: 'email-failed:' + String(delivery._id),
    });
  }
  return updated;
}

// Attempts one delivery. Safe to call more than once: the delivery is claimed atomically,
// and the configured provider is chosen at attempt time so existing failed jobs can be
// retried after switching between Resend and SMTP.
export async function attemptDelivery(deliveryId, { manual = false } = {}) {
  const now = new Date();
  let claimed;
  if (manual) {
    claimed = await EmailDelivery.findOneAndUpdate(
      { _id: deliveryId, status: { $in: ['failed', 'retrying', 'pending'] } },
      { $set: { status: 'pending', lastAttemptAt: now, nextAttemptAt: null, updatedAt: now }, $inc: { attempts: 1 } },
      { returnDocument: 'after' }
    );
  } else {
    claimed = await EmailDelivery.findOneAndUpdate(
      {
        _id: deliveryId,
        status: { $in: ['pending', 'retrying'] },
        $expr: { $lt: ['$attempts', '$maxAttempts'] },
      },
      { $set: { status: 'pending', lastAttemptAt: now, updatedAt: now }, $inc: { attempts: 1 } },
      { returnDocument: 'after' }
    );
  }
  if (!claimed) return null;

  const provider = emailProvider();
  refreshDeliveryEnvelope(claimed);
  const configError = claimed.type === 'reply' ? replyConfigError() : emailConfigError();
  if (configError) return markFailure(claimed, configError, { retryable: false, provider });

  try {
    const providerMessageId = provider === 'smtp' ? await sendViaSmtp(claimed) : await sendViaResend(claimed);
    const sentAt = new Date();
    const updated = await EmailDelivery.findByIdAndUpdate(
      claimed._id,
      {
        $set: {
          status: 'sent',
          provider,
          from: claimed.from,
          to: claimed.to,
          replyTo: claimed.replyTo || '',
          providerMessageId,
          sentAt,
          lastError: '',
          nextAttemptAt: null,
          updatedAt: sentAt,
        },
      },
      { returnDocument: 'after' }
    );

    if (claimed.type === 'admin_notification') {
      await updateMessageForDelivery(claimed, {
        emailStatus: 'sent',
        emailProvider: provider,
        providerMessageId,
        emailSentAt: sentAt,
        emailLastError: '',
        emailAttempts: claimed.attempts,
        emailLastAttemptAt: sentAt,
      });
    } else if (claimed.type === 'reply') {
      await updateMessageForDelivery(claimed, { emailStatus: 'sent' });
    }
    return updated;
  } catch (err) {
    return markFailure(claimed, err && err.message ? err.message : 'Email delivery failed.', { provider });
  }
}

// Finds deliveries whose retry window has arrived and attempts them.
export async function processDueDeliveries() {
  const now = new Date();
  const stalePending = new Date(Date.now() - 10 * 60 * 1000);
  const due = await EmailDelivery.find({
    $expr: { $lt: ['$attempts', '$maxAttempts'] },
    $or: [
      { status: 'retrying', nextAttemptAt: { $lte: now } },
      { status: 'pending', lastAttemptAt: { $lte: stalePending } },
    ],
  })
    .sort({ nextAttemptAt: 1 })
    .limit(10)
    .select('_id');

  const results = [];
  for (const item of due) {
    const result = await attemptDelivery(item._id);
    if (result) results.push(result);
  }
  return results;
}

// Saves the message's email notification job and immediately attempts the first send.
export async function queueAdminNotification(message) {
  const template = buildAdminNotification(message);
  const delivery = await createDelivery({
    type: 'admin_notification',
    message: message._id,
    to: process.env.ADMIN_NOTIFICATION_EMAIL || 'unconfigured@localhost',
    from: process.env.EMAIL_FROM || 'unconfigured@localhost',
    replyTo: message.email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    provider: emailProvider(),
    idempotencyKey: 'contact-admin:' + String(message._id),
  });
  const attempted = await attemptDelivery(delivery._id);
  return attempted || delivery;
}

export async function queueVisitorAcknowledgement(message) {
  const template = buildVisitorAcknowledgement(message);
  const delivery = await createDelivery({
    type: 'visitor_acknowledgement',
    message: message._id,
    to: message.email,
    from: process.env.EMAIL_FROM || 'unconfigured@localhost',
    replyTo: process.env.EMAIL_REPLY_TO || process.env.ADMIN_NOTIFICATION_EMAIL || '',
    subject: template.subject,
    html: template.html,
    text: template.text,
    provider: emailProvider(),
    idempotencyKey: 'contact-ack:' + String(message._id),
  });
  const attempted = await attemptDelivery(delivery._id);
  return attempted || delivery;
}

export async function queueReply(message, body) {
  const template = buildReply(message, body);
  // Same message + same body always maps to the same job: a retried click after a timeout
  // can never send the visitor a duplicate reply.
  const fingerprint = crypto.createHash('sha256').update(String(body).trim()).digest('hex').slice(0, 24);
  const delivery = await createDelivery({
    type: 'reply',
    message: message._id,
    to: message.email,
    from: process.env.EMAIL_FROM || 'unconfigured@localhost',
    replyTo: process.env.EMAIL_REPLY_TO || process.env.ADMIN_NOTIFICATION_EMAIL || '',
    subject: template.subject,
    html: template.html,
    text: template.text,
    provider: emailProvider(),
    idempotencyKey: 'reply:' + String(message._id) + ':' + fingerprint,
  });
  if (delivery.status === 'sent' || delivery.status === 'delivered') return delivery;
  const attempted = await attemptDelivery(delivery._id);
  return attempted || delivery;
}

export default {
  emailConfigError,
  replyConfigError,
  emailConfigured,
  attemptDelivery,
  processDueDeliveries,
  queueAdminNotification,
  queueVisitorAcknowledgement,
  queueReply,
  createDelivery,
  buildAdminNotification,
  buildVisitorAcknowledgement,
  buildReply,
};
