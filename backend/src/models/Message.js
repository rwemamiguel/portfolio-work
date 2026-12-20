import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const EMAIL_STATUSES = ['pending', 'sent', 'delivered', 'bounced', 'complained', 'failed', 'retrying'];

// One document per contact-form submission. The message is always stored first; email
// delivery is tracked separately and can fail without losing the submission.
const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    subject: { type: String, trim: true, maxlength: 200, default: '' },
    message: { type: String, required: true, maxlength: 5000 },
    status: { type: String, enum: ['new', 'read', 'archived'], default: 'new' },
    read: { type: Boolean, default: false }, // kept in sync with status for older clients

    // Email delivery tracking
    emailStatus: { type: String, enum: EMAIL_STATUSES, default: 'pending' },
    emailProvider: { type: String, default: 'resend' },
    providerMessageId: { type: String, default: '' },
    emailSentAt: { type: Date },
    emailLastError: { type: String, default: '' },
    emailAttempts: { type: Number, default: 0 },
    emailLastAttemptAt: { type: Date },
    notificationType: { type: String, default: 'contact_admin' },

    // Reply tracking
    repliedAt: { type: Date },
    replyCount: { type: Number, default: 0 },

    // Abuse / duplicate protection
    dedupeHash: { type: String, default: '', index: true },
    pageUrl: { type: String, default: '', maxlength: 300 },

    readAt: { type: Date },
    archivedAt: { type: Date },
  },
  { timestamps: true }
);
cleanJson(messageSchema);

messageSchema.index({ createdAt: -1 });
messageSchema.index({ status: 1, createdAt: -1 });
messageSchema.index({ emailStatus: 1 });

export default mongoose.model('Message', messageSchema);
