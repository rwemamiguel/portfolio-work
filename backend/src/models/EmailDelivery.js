import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const DELIVERY_STATUSES = ['pending', 'sent', 'delivered', 'bounced', 'failed', 'retrying', 'complained'];

// One document per transactional email we intend to send. Persisting the job first makes
// retries idempotent and lets the dashboard show honest delivery status.
const emailDeliverySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['admin_notification', 'visitor_acknowledgement', 'reply', 'appointment_notification', 'system'],
      required: true,
    },
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', index: true },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', index: true },
    to: { type: String, required: true },
    from: { type: String, required: true },
    replyTo: { type: String, default: '' },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    text: { type: String, default: '' },
    idempotencyKey: { type: String, required: true, unique: true },
    provider: { type: String, default: 'resend' },
    providerMessageId: { type: String, default: '', index: true },
    status: { type: String, enum: DELIVERY_STATUSES, default: 'pending' },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    lastError: { type: String, default: '' },
    lastAttemptAt: { type: Date },
    nextAttemptAt: { type: Date, default: Date.now },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
    bouncedAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
cleanJson(emailDeliverySchema);

emailDeliverySchema.index({ status: 1, nextAttemptAt: 1 });

export default mongoose.model('EmailDelivery', emailDeliverySchema);
