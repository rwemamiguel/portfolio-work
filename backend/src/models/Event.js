import mongoose from 'mongoose';

// One tiny document per page view or link click.
// MongoDB deletes them by itself after 90 days (the "expires" setting), which keeps the
// free 512 MB Atlas cluster from filling up.
const eventSchema = new mongoose.Schema({
  type: { type: String, enum: ['pageview', 'click'], required: true },
  path: { type: String, default: '/' },
  label: { type: String, default: '' }, // for clicks, e.g. "My App - Live demo"
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
});

export default mongoose.model('Event', eventSchema);
