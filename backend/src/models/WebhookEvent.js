import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

// Records received third-party webhooks so retries are processed idempotently.
const webhookEventSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['cal', 'resend'], required: true },
    eventKey: { type: String, required: true },
    eventType: { type: String, default: '' },
    status: { type: String, enum: ['processing', 'processed', 'failed'], default: 'processing' },
    error: { type: String, default: '' },
    payloadHash: { type: String, default: '' },
    attempts: { type: Number, default: 1 },
    receivedAt: { type: Date, default: Date.now },
    processedAt: { type: Date },
  },
  { timestamps: true }
);
cleanJson(webhookEventSchema);

webhookEventSchema.index({ provider: 1, eventKey: 1 }, { unique: true });
webhookEventSchema.index({ receivedAt: -1 });

export default mongoose.model('WebhookEvent', webhookEventSchema);
