import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Post from '../models/Post.js';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import VisitorSession from '../models/VisitorSession.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { isAdminCookieToken } from '../middleware/auth.js';
import { resolveVisitor, signVisitorSocketToken } from '../middleware/visitor.js';
import { trackEvent } from '../lib/tracking.js';
import { getLiveSnapshot, emitToAdmins } from '../lib/realtime.js';
import { analyticsEventSchema, formatZodError } from '../validation/schemas.js';
import { isBotUserAgent } from '../lib/analytics.js';

const router = Router();

const eventLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many analytics events.' },
});

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGEVIEW_DEDUPE_MS = 15000;

function isAdminRequest(req) {
  return isAdminCookieToken(req.cookies && req.cookies.token);
}

// GET /api/analytics/session
// Issues the server-signed anonymous visitor cookie and returns a short-lived Socket.IO
// token. The browser never chooses or supplies a visitor id.
router.get('/session', asyncHandler(async (req, res) => {
  const visitor = await resolveVisitor(req, res);
  res.json({
    socketToken: signVisitorSocketToken(visitor),
    isNewVisitor: visitor.isNewVisitor,
    isNewSession: visitor.isNewSession,
  });
}));

// POST /api/analytics/events
// Public event ingestion. Visitor and session ids come only from the server-signed cookie.
router.post('/events', eventLimiter, asyncHandler(async (req, res) => {
  if (isAdminRequest(req)) return res.status(202).json({ ok: true, excluded: 'admin' });
  if (isBotUserAgent(req.get('user-agent'))) return res.status(202).json({ ok: true, excluded: 'bot' });

  const parsed = analyticsEventSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });
  const data = parsed.data;

  const visitor = await resolveVisitor(req, res);
  const rawPath = typeof data.path === 'string' ? data.path : '/';
  // Same normalisation as trackEvent so the dedupe key matches the stored path.
  const path = rawPath.charAt(0) === '/' ? rawPath.split('?')[0].split('#')[0].slice(0, 200) || '/' : '/';
  const label = data.label || '';
  let dedupeKey;
  if (data.type === 'pageview') {
    dedupeKey = 'pv:' + visitor.visitorId + ':' + visitor.sessionId + ':' + path + ':' + Math.floor(Date.now() / PAGEVIEW_DEDUPE_MS);
  } else if (data.type === 'project_view' && data.projectId) {
    dedupeKey = 'project_view:' + visitor.visitorId + ':' + visitor.sessionId + ':' + data.projectId;
  } else if (data.type === 'blog_view' && data.postId) {
    dedupeKey = 'blog_view:' + visitor.visitorId + ':' + visitor.sessionId + ':' + data.postId;
  }

  const result = await trackEvent({
    type: data.type,
    visitor,
    req,
    path,
    label,
    projectId: data.projectId || undefined,
    postId: data.postId || undefined,
    dedupeKey,
  });

  if (!result.duplicate && !result.error) {
    if (data.type === 'project_view' && data.projectId && mongoose.isValidObjectId(data.projectId)) {
      Project.updateOne({ _id: data.projectId }, { $inc: { views: 1 } }).catch(function () {});
    }
    if (data.type === 'blog_view' && data.postId && mongoose.isValidObjectId(data.postId)) {
      Post.updateOne({ _id: data.postId }, { $inc: { views: 1 } }).catch(function () {});
    }
    if (['click', 'external_click', 'github_click', 'resume_download', 'booking_click', 'project_click'].includes(data.type)) {
      emitToAdmins('analytics:click', { label: label || data.type, path, type: data.type, at: new Date().toISOString() });
    }
  }

  res.status(202).json({ ok: true });
}));

function parseDate(value, endOfDay) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = new Date(trimmed + 'T00:00:00.000Z');
    if (Number.isNaN(date.getTime())) return null;
    if (endOfDay) date.setUTCHours(23, 59, 59, 999);
    return date;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function topListFromMap(map, limit) {
  return Object.keys(map)
    .map(function (key) { return { label: key || '(none)', count: map[key] }; })
    .sort(function (a, b) { return b.count - a.count; })
    .slice(0, limit);
}

// GET /api/analytics/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
// Aggregation pipelines only - no event documents are loaded into Node memory.
router.get('/summary', requireAuth, asyncHandler(async (req, res) => {
  const now = new Date();
  const to = req.query.to ? parseDate(req.query.to, true) : now;
  const from = req.query.from ? parseDate(req.query.from, false) : (to ? new Date(to.getTime() - 29 * DAY_MS) : null);
  if (!from || !to) return res.status(400).json({ error: 'Use valid dates (YYYY-MM-DD or ISO) for from and to.' });
  if (from > to) return res.status(400).json({ error: 'The start date must be before the end date.' });
  if (to.getTime() - from.getTime() > 366 * DAY_MS) return res.status(400).json({ error: 'Date ranges are limited to 366 days.' });

  const timezone = process.env.ANALYTICS_TIMEZONE || 'UTC';
  const sameDay = dateKey(from) === dateKey(to);

  const [facet] = await AnalyticsEvent.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              events: { $sum: 1 },
              visitors: { $addToSet: { $ifNull: ['$visitorId', ''] } },
              sessions: { $addToSet: { $ifNull: ['$sessionId', ''] } },
            },
          },
          {
            $project: {
              _id: 0,
              events: 1,
              uniqueVisitors: { $size: { $setDifference: ['$visitors', ['']] } },
              sessions: { $size: { $setDifference: ['$sessions', ['']] } },
            },
          },
        ],
        types: [{ $group: { _id: '$type', count: { $sum: 1 } } }],
        series: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: timezone } },
              pageviews: { $sum: { $cond: [{ $eq: ['$type', 'pageview'] }, 1, 0] } },
              events: { $sum: 1 },
              visitors: { $addToSet: { $ifNull: ['$visitorId', ''] } },
              sessions: { $addToSet: { $ifNull: ['$sessionId', ''] } },
              bookings: { $sum: { $cond: [{ $eq: ['$type', 'booking_created'] }, 1, 0] } },
              contactSubmits: { $sum: { $cond: [{ $eq: ['$type', 'contact_submit'] }, 1, 0] } },
              resumeDownloads: { $sum: { $cond: [{ $eq: ['$type', 'resume_download'] }, 1, 0] } },
            },
          },
          {
            $project: {
              pageviews: 1,
              events: 1,
              bookings: 1,
              contactSubmits: 1,
              resumeDownloads: 1,
              uniqueVisitors: { $size: { $setDifference: ['$visitors', ['']] } },
              sessions: { $size: { $setDifference: ['$sessions', ['']] } },
            },
          },
          { $sort: { _id: 1 } },
        ],
        topPages: [
          { $match: { type: 'pageview' } },
          { $group: { _id: '$path', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ],
        topClicks: [
          { $match: { type: { $in: ['click', 'external_click', 'github_click', 'resume_download', 'booking_click', 'project_click'] } } },
          { $group: { _id: { $cond: [{ $eq: ['$label', ''] }, '$type', '$label'] }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
        topProjects: [
          { $match: { type: 'project_view', projectId: { $ne: null } } },
          { $group: { _id: '$projectId', views: { $sum: 1 } } },
          { $sort: { views: -1 } },
          { $limit: 10 },
          { $lookup: { from: 'projects', localField: '_id', foreignField: '_id', as: 'project' } },
          { $unwind: { path: '$project', preserveNullAndEmptyArrays: true } },
          { $project: { _id: 0, id: '$_id', views: 1, title: { $ifNull: ['$project.title', 'Deleted project'] } } },
        ],
        topPosts: [
          { $match: { type: 'blog_view', postId: { $ne: null } } },
          { $group: { _id: '$postId', views: { $sum: 1 } } },
          { $sort: { views: -1 } },
          { $limit: 10 },
          { $lookup: { from: 'posts', localField: '_id', foreignField: '_id', as: 'post' } },
          { $unwind: { path: '$post', preserveNullAndEmptyArrays: true } },
          { $project: { _id: 0, id: '$_id', views: 1, title: { $ifNull: ['$post.title', 'Deleted post'] }, slug: { $ifNull: ['$post.slug', ''] } } },
        ],
        sources: [
          { $match: { type: 'pageview' } },
          { $group: { _id: '$source', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
        devices: [
          { $group: { _id: '$device', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
      },
    },
  ]);

  const [returningVisitors, newVisitors, visitorProfiles] = await Promise.all([
    VisitorSession.countDocuments({ lastSeenAt: { $gte: from, $lte: to }, sessionCount: { $gt: 1 } }),
    VisitorSession.countDocuments({ firstSeenAt: { $gte: from, $lte: to } }),
    VisitorSession.countDocuments({ lastSeenAt: { $gte: from, $lte: to } }),
  ]);

  const totals = (facet.totals && facet.totals[0]) || { events: 0, uniqueVisitors: 0, sessions: 0 };
  const typeMap = {};
  (facet.types || []).forEach(function (entry) { typeMap[entry._id] = entry.count; });
  const count = function (type) { return typeMap[type] || 0; };

  const seriesMap = {};
  (facet.series || []).forEach(function (entry) { seriesMap[entry._id] = entry; });
  const series = [];
  if (sameDay) {
    const entry = seriesMap[dateKey(from)] || {};
    series.push({
      date: dateKey(from),
      pageviews: entry.pageviews || 0,
      events: entry.events || 0,
      uniqueVisitors: entry.uniqueVisitors || 0,
      sessions: entry.sessions || 0,
      bookings: entry.bookings || 0,
      contactSubmits: entry.contactSubmits || 0,
      resumeDownloads: entry.resumeDownloads || 0,
    });
  } else {
    // Fill missing calendar days with real zeros so charts have no gaps.
    const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    const last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
    let guard = 0;
    while (cursor <= last && guard < 400) {
      const key = dateKey(cursor);
      const entry = seriesMap[key] || {};
      series.push({
        date: key,
        pageviews: entry.pageviews || 0,
        events: entry.events || 0,
        uniqueVisitors: entry.uniqueVisitors || 0,
        sessions: entry.sessions || 0,
        bookings: entry.bookings || 0,
        contactSubmits: entry.contactSubmits || 0,
        resumeDownloads: entry.resumeDownloads || 0,
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
  }

  const live = getLiveSnapshot();
  const pages = live && live.pages ? live.pages : {};
  const bookingClicks = count('booking_click');
  const bookings = count('booking_created');

  res.json({
    range: { from: from.toISOString(), to: to.toISOString(), timezone: timezone, sameDay: sameDay },
    live: { online: live && typeof live.online === 'number' ? live.online : 0, pages: pages },
    overview: {
      pageviews: count('pageview'),
      events: totals.events,
      uniqueVisitors: totals.uniqueVisitors,
      sessions: totals.sessions,
      visitorProfiles: visitorProfiles,
      returningVisitors: returningVisitors,
      newVisitors: newVisitors,
      contactSubmits: count('contact_submit'),
      resumeDownloads: count('resume_download'),
      githubClicks: count('github_click'),
      projectViews: count('project_view'),
      blogViews: count('blog_view'),
      bookingClicks: bookingClicks,
      bookings: bookings,
      bookingsCancelled: count('booking_cancelled'),
      bookingsRescheduled: count('booking_rescheduled'),
      bookingConversionRate: bookingClicks > 0 ? Math.round((bookings / bookingClicks) * 1000) / 10 : null,
    },
    series: series,
    topPages: (facet.topPages || []).map(function (row) { return { label: row._id || '/', count: row.count }; }),
    topClicks: (facet.topClicks || []).map(function (row) { return { label: row._id || '(unlabelled)', count: row.count }; }),
    topProjects: facet.topProjects || [],
    topPosts: facet.topPosts || [],
    sources: (facet.sources || []).map(function (row) { return { label: row._id || 'direct', count: row.count }; }),
    devices: (facet.devices || []).map(function (row) { return { label: row._id || 'other', count: row.count }; }),
    eventTypes: (facet.types || []).map(function (row) { return { label: row._id, count: row.count }; }).sort(function (a, b) { return b.count - a.count; }),
  });
}));

export default router;
