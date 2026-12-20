import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const chatMessageSchema = new mongoose.Schema(
  {
    from: { type: String, enum: ['visitor', 'admin'], required: true },
    text: { type: String, required: true, maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

// One conversation per verified visitor (visitorId comes from the server-signed visitor token).
const chatSessionSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, unique: true },
    name: { type: String, default: 'Visitor', maxlength: 40 },
    messages: { type: [chatMessageSchema], default: [] },
    unreadByAdmin: { type: Boolean, default: false },
    unreadByVisitor: { type: Boolean, default: false },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    closedAt: { type: Date },
    archivedAt: { type: Date },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
cleanJson(chatSessionSchema);

chatSessionSchema.index({ lastMessageAt: -1 });
chatSessionSchema.index({ status: 1 });
chatSessionSchema.index({ unreadByAdmin: 1 });

export default mongoose.model('ChatSession', chatSessionSchema);
