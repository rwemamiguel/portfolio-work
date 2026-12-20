import mongoose from 'mongoose';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import VisitorSession from '../models/VisitorSession.js';
import { isBotUserAgent, deviceFromUa, safeReferrer, sourceFromReferrer } from './analytics.js';

export const CLIENT_EVENT_TYPES = ['click', 'project_view', 'project_click', 'github_click', 'resume_download', 'blog_view', 'booking_click', 'external_click'];

function cleanPath(value) {
  if (!value || typeof value !== 'string' || value.charAt(0) !== '/') return '/';
  return value.split('?')[0].split('#')[0].slice(0, 200) || '/';
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

// Central event writer. Analytics failures must never break the visitor's action, so every
// caller gets a soft result and database errors are swallowed.
export async function trackEvent({ type, visitor, req, path = '/', label = '', projectId, postId, meta, dedupeKey }) {
  try {
    const userAgent = (req && req.get && req.get('user-agent')) || '';
    if (isBotUserAgent(userAgent)) return { skipped: 'bot' };

    const device = (visitor && visitor.device) || deviceFromUa(userAgent);
    const host = (req && req.get && req.get('host')) || '';
    const rawReferrer = (req && req.get && req.get('referer')) || '';
    const referrer = visitor && visitor.referrer !== undefined ? visitor.referrer : safeReferrer(rawReferrer, host);
    const source = (visitor && visitor.source) || sourceFromReferrer(rawReferrer, host);

    const doc = {
      type,
      path: cleanPath(path),
      label: cleanText(label, 160),
      device,
      source: source || 'direct',
      referrer: referrer || '',
      createdAt: new Date(),
    };
    if (visitor && visitor.visitorId) doc.visitorId = visitor.visitorId;
    if (visitor && visitor.sessionId) doc.sessionId = visitor.sessionId;
    if (projectId && mongoose.isValidObjectId(projectId)) doc.projectId = projectId;
    if (postId && mongoose.isValidObjectId(postId)) doc.postId = postId;
    if (meta && typeof meta === 'object') doc.meta = meta;
    if (dedupeKey) doc.dedupeKey = dedupeKey;

    const event = await AnalyticsEvent.create(doc);

    if (visitor && visitor.visitorId && visitor.sessionId) {
      const inc = { totalEvents: 1, 'sessions.$[s].events': 1 };
      if (type === 'pageview') {
        inc.totalPageviews = 1;
        inc['sessions.$[s].pageviews'] = 1;
      }
      await VisitorSession.updateOne(
        { visitorId: visitor.visitorId, 'sessions.sessionId': visitor.sessionId },
        {
          $set: { lastSeenAt: new Date(), lastDevice: device, 'sessions.$[s].lastSeenAt': new Date() },
          $inc: inc,
        },
        { arrayFilters: [{ 's.sessionId': visitor.sessionId }] }
      ).catch(function () {});
    }

    return { event };
  } catch (err) {
    if (err && err.code === 11000) return { duplicate: true };
    return { error: err.message };
  }
}

export default { trackEvent, CLIENT_EVENT_TYPES };
