import crypto from 'crypto';
import { Router } from 'express';
import { Resend } from 'resend';
import EmailDelivery from '../models/EmailDelivery.js';
import Message from '../models/Message.js';
import asyncHandler from '../lib/asyncHandler.js';
import { claimWebhook, finishWebhook } from '../lib/webhooks.js';
import { createNotification } from '../lib/notifications.js';
import { emitToAdmins } from '../lib/realtime.js';
import logger from '../lib/logger.js';

const router = Router();

const verifier = new Resend('re_webhook_verification_only');

// POST /api/webhooks/resend
// Resend signs webhooks using Svix. Verification runs on the exact raw request body.
router.post('/', asyncHandler(async (req, res) => {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: 'Resend webhooks are not configured.' });

  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : '');
  if (!raw || raw.length === 0) return res.status(400).json({ error: 'Empty webhook body.' });

  const headers = {
    id: req.get('svix-id') || req.get('webhook-id') || '',
    timestamp: req.get('svix-timestamp') || req.get('webhook-timestamp') || '',
    signature: req.get('svix-signature') || req.get('webhook-signature') || '',
  };
  if (!headers.id || !headers.timestamp || !headers.signature) {
    return res.status(401).json({ error: 'Missing webhook signature headers.' });
  }

  let event;
  try {
    event = verifier.webhooks.verify({ payload: raw.toString('utf8'), headers, webhookSecret: secret });
  } catch (err) {
    logger.warn('Rejected Resend webhook with invalid signature', { requestId: req.id });
    return res.status(401).json({ error: 'Invalid signature.' });
  }
  if (!event || typeof event !== 'object' || !event.type) {
    return res.status(400).json({ error: 'Invalid payload.' });
  }

  const payloadHash = crypto.createHash('sha256').update(raw).digest('hex');
  const eventKey = headers.id || payloadHash;
  const claim = await claimWebhook({ provider: 'resend', eventKey, eventType: event.type, payloadHash });
  if (claim.status === 'duplicate') return res.json({ received: true, duplicate: true });

  try {
    const data = event.data || {};
    const emailId = data.email_id || data.id || '';
    if (!emailId) {
      await finishWebhook(claim.record);
      return res.json({ received: true, ignored: true });
    }

    const delivery = await EmailDelivery.findOne({ providerMessageId: emailId, provider: 'resend' });
    if (!delivery) {
      // The provider can deliver this webhook before our send call has stored the provider id.
      // Returning a non-2xx lets Resend retry; the same event key is reclaimed safely.
      await finishWebhook(claim.record, new Error('Unknown email id: ' + emailId));
      claim.record.status = 'failed';
      await claim.record.save().catch(function () {});
      return res.status(404).json({ error: 'Unknown delivery.' });
    }

    const now = new Date();
    const set = { updatedAt: now };
    let notify = false;
    let notificationTitle = '';
    let failureMessage = '';

    if (event.type === 'email.sent') {
      set.status = 'sent';
      set.sentAt = delivery.sentAt || now;
    } else if (event.type === 'email.delivered') {
      set.status = 'delivered';
      set.deliveredAt = now;
      set.lastError = '';
    } else if (event.type === 'email.bounced') {
      set.status = 'bounced';
      set.bouncedAt = now;
      failureMessage = data.bounce?.message || data.bounce?.subType || data.reason || 'The recipient address bounced.';
      set.lastError = failureMessage;
      notify = true;
      notificationTitle = 'Email bounced';
    } else if (event.type === 'email.complained') {
      set.status = 'complained';
      failureMessage = 'The recipient marked the email as spam.';
      set.lastError = failureMessage;
      notify = true;
      notificationTitle = 'Email marked as spam';
    } else if (event.type === 'email.failed') {
      set.status = 'failed';
      failureMessage = data.failed?.reason || data.error?.message || data.reason || 'The email provider failed to send this message.';
      set.lastError = failureMessage;
      notify = true;
      notificationTitle = 'Email failed';
    } else {
      // email.delivery_delayed and any future informational events: record nothing destructive.
      await finishWebhook(claim.record);
      return res.json({ received: true, ignored: true });
    }

    const updated = await EmailDelivery.findByIdAndUpdate(delivery._id, { $set: set, $setOnInsert: {} }, { returnDocument: 'after' });

    if (delivery.message && delivery.type === 'admin_notification') {
      const messageUpdate = {
        emailStatus: set.status,
        emailLastError: set.lastError || '',
        emailAttempts: updated ? updated.attempts : delivery.attempts,
        emailLastAttemptAt: now,
      };
      if (set.status === 'sent' || set.status === 'delivered') {
        messageUpdate.emailSentAt = delivery.sentAt || now;
        messageUpdate.providerMessageId = emailId;
      }
      const message = await Message.findByIdAndUpdate(delivery.message, { $set: messageUpdate }, { returnDocument: 'after' });
      if (message) {
        emitToAdmins('inbox:update', {
          id: message.id,
          emailStatus: message.emailStatus,
          emailLastError: message.emailLastError,
          providerMessageId: message.providerMessageId,
          emailSentAt: message.emailSentAt,
        });
      }
    }

    if (notify) {
      await createNotification({
        type: set.status === 'bounced' || set.status === 'complained' ? 'email_bounced' : 'email_failed',
        title: notificationTitle + (delivery.to ? ': ' + delivery.to : ''),
        body: failureMessage.slice(0, 300),
        section: delivery.type === 'reply' ? 'inbox' : 'inbox',
        data: { deliveryId: String(delivery._id), messageId: delivery.message ? String(delivery.message) : null },
        dedupeKey: 'resend:' + eventKey,
      }).catch(function () {});
    }

    await finishWebhook(claim.record);
    res.json({ received: true });
  } catch (err) {
    await finishWebhook(claim.record, err);
    logger.error('Resend webhook processing failed', { error: err.message, type: event.type });
    res.status(500).json({ error: 'Webhook could not be processed.' });
  }
}));

export default router;
