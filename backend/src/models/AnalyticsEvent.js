import mongoose from 'mongoose';

const RETENTION_DAYS = Math.max(1, Number(process.env.ANALYTICS_RETENTION_DAYS || 180));

export const ANALYTICS_EVENT_TYPES = [
  'pageview',
  'click',
  'project_view',
  'project_click',
  'github_click',
  'resume_download',
  'contact_submit',
  'blog_view',
  'booking_click',
  'external_click',
  'booking_created',
  'booking_cancelled',
  'booking_rescheduled',
];

// One tiny document per tracked event. MongoDB removes them automatically after the
// configured retention window (TTL index) so the free Atlas tier does not fill up.
// We never store raw IP addresses here.
const analyticsEventSchema = new mongoose.Schema({
  type: { type: String, enum: ANALYTICS_EVENT_TYPES, required: true },
  path: { type: String, default: '/' },
  label: { type: String, default: '' },
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
  postId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
  visitorId: { type: String, default: '' },
  sessionId: { type: String, default: '' },
  device: { type: String, enum: ['desktop', 'mobile', 'tablet', 'other'], default: 'other' },
  source: { type: String, default: 'direct' },
  referrer: { type: String, default: '' },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  dedupeKey: { type: String },
  createdAt: { type: Date, default: Date.now, expires: RETENTION_DAYS * 24 * 60 * 60 },
});

analyticsEventSchema.index({ type: 1, createdAt: -1 });
analyticsEventSchema.index({ visitorId: 1, createdAt: -1 });
analyticsEventSchema.index({ sessionId: 1, createdAt: -1 });
analyticsEventSchema.index({ projectId: 1, createdAt: -1 });
analyticsEventSchema.index({ postId: 1, createdAt: -1 });
analyticsEventSchema.index({ createdAt: -1 });
analyticsEventSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export default mongoose.model('AnalyticsEvent', analyticsEventSchema);
