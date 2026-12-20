import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const visitSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true },
    startedAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    pageviews: { type: Number, default: 0 },
    events: { type: Number, default: 0 },
  },
  { _id: false }
);

// Stable anonymous visitor identity. visitorId is generated and signed by the server;
// clients never supply it directly.
const visitorSessionSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, unique: true },
    sessionCount: { type: Number, default: 1 },
    sessions: { type: [visitSchema], default: [] },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    totalPageviews: { type: Number, default: 0 },
    totalEvents: { type: Number, default: 0 },
    firstReferrer: { type: String, default: '' },
    firstSource: { type: String, default: 'direct' },
    firstDevice: { type: String, default: 'other' },
    lastDevice: { type: String, default: 'other' },
  },
  { timestamps: true }
);
cleanJson(visitorSessionSchema);

visitorSessionSchema.index({ lastSeenAt: -1 });
visitorSessionSchema.index({ sessionCount: 1 });
visitorSessionSchema.index({ firstSeenAt: -1 });

export default mongoose.model('VisitorSession', visitorSessionSchema);
