import WebhookEvent from '../models/WebhookEvent.js';

// Reserves an idempotency key for a provider webhook. Returns status:
//   'new'      -> caller should process and then call finishWebhook
//   'duplicate'-> already processed (or currently processing); caller should return 200
export async function claimWebhook({ provider, eventKey, eventType, payloadHash }) {
  try {
    const created = await WebhookEvent.create({
      provider,
      eventKey,
      eventType: eventType || '',
      payloadHash: payloadHash || eventKey,
      status: 'processing',
    });
    return { status: 'new', record: created };
  } catch (err) {
    if (!err || err.code !== 11000) throw err;
    const existing = await WebhookEvent.findOne({ provider, eventKey });
    if (!existing) return { status: 'duplicate', record: null };
    if (existing.status === 'processed') return { status: 'duplicate', record: existing };
    if (existing.status === 'failed') {
      existing.status = 'processing';
      existing.error = '';
      existing.attempts = (existing.attempts || 1) + 1;
      await existing.save();
      return { status: 'new', record: existing };
    }
    return { status: 'duplicate', record: existing };
  }
}

export async function finishWebhook(record, error) {
  if (!record) return;
  if (error) {
    record.status = 'failed';
    record.error = String(error && error.message ? error.message : error).slice(0, 500);
  } else {
    record.status = 'processed';
    record.processedAt = new Date();
    record.error = '';
  }
  await record.save().catch(function () {});
}
