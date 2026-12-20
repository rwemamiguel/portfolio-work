import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const NOTIFICATION_TYPES = [
  'contact_message',
  'chat_message',
  'appointment_created',
  'appointment_rescheduled',
  'appointment_cancelled',
  'email_failed',
  'email_bounced',
  'security',
  'system',
];

const notificationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 200 },
    body: { type: String, default: '', maxlength: 1000 },
    section: { type: String, default: 'overview' }, // dashboard panel to open
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    read: { type: Boolean, default: false },
    readAt: { type: Date },
    dedupeKey: { type: String },
  },
  { timestamps: true }
);
cleanJson(notificationSchema);

notificationSchema.index({ read: 1, createdAt: -1 });
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export default mongoose.model('Notification', notificationSchema);
