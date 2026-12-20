import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import VisitorSession from '../models/VisitorSession.js';
import { deviceFromUa, safeReferrer, sourceFromReferrer } from '../lib/analytics.js';
import { issueVisitorCookieValue, visitorCookieOptions, VISITOR_COOKIE, VISITOR_SESSION_TTL_MS, verifyVisitorCookieValue } from '../lib/cookies.js';

function newId() {
  return crypto.randomBytes(16).toString('hex');
}

// Resolves (or issues) the server-signed anonymous visitor + session identity.
// The browser never chooses its own visitor id.
export async function resolveVisitor(req, res, options = {}) {
  const now = Date.now();
  const existing = verifyVisitorCookieValue(req.cookies && req.cookies[VISITOR_COOKIE]);
  const userAgent = req.get('user-agent') || '';
  const device = deviceFromUa(userAgent);
  const host = req.get('host') || '';
  const rawReferrer = req.get('referer') || '';
  const referrer = safeReferrer(rawReferrer, host);
  const source = sourceFromReferrer(rawReferrer, host);

  let visitorId;
  let sessionId;
  let issuedAt;
  let isNewSession = false;
  let isNewVisitor = false;

  if (existing) {
    visitorId = existing.visitorId;
    if (now - existing.issuedAt <= VISITOR_SESSION_TTL_MS) {
      sessionId = existing.sessionId;
      issuedAt = existing.issuedAt;
    } else {
      sessionId = newId();
      issuedAt = now;
      isNewSession = true;
    }
  } else {
    visitorId = newId();
    sessionId = newId();
    issuedAt = now;
    isNewSession = true;
    isNewVisitor = true;
  }

  let returning = false;
  let doc = await VisitorSession.findOne({ visitorId });

  if (!doc) {
    doc = await VisitorSession.create({
      visitorId,
      sessionCount: 1,
      sessions: [{ sessionId, startedAt: new Date(issuedAt), lastSeenAt: new Date(now), pageviews: 0, events: 0 }],
      firstSeenAt: new Date(now),
      lastSeenAt: new Date(now),
      firstReferrer: referrer,
      firstSource: source,
      firstDevice: device,
      lastDevice: device,
    });
  } else {
    if (isNewSession && !isNewVisitor) returning = true;
    if (isNewSession) {
      doc.sessionCount += 1;
      doc.sessions.push({ sessionId, startedAt: new Date(issuedAt), lastSeenAt: new Date(now), pageviews: 0, events: 0 });
      if (doc.sessions.length > 30) doc.sessions = doc.sessions.slice(-30);
    } else {
      const session = doc.sessions.find((item) => item.sessionId === sessionId);
      if (session) session.lastSeenAt = new Date(now);
      else doc.sessions.push({ sessionId, startedAt: new Date(issuedAt), lastSeenAt: new Date(now), pageviews: 0, events: 0 });
    }
    doc.lastSeenAt = new Date(now);
    doc.lastDevice = device;
    await doc.save();
  }

  if (!existing || isNewSession || existing.sessionId !== sessionId) {
    if (options.setCookie !== false) {
      res.cookie(VISITOR_COOKIE, issueVisitorCookieValue(visitorId, sessionId, issuedAt), visitorCookieOptions());
    }
  }

  req.visitor = { visitorId, sessionId, issuedAt, isNewVisitor, isNewSession, returning, device, referrer, source };
  return req.visitor;
}

export function ensureVisitorSession(req, res, next) {
  resolveVisitor(req, res)
    .then(function () {
      next();
    })
    .catch(next);
}

// Short-lived server-signed token used to authenticate the Socket.IO visitor connection.
// This works even when the socket host is on a different origin than the site (cookies are not
// sent cross-site), while still never trusting a client-chosen visitor id.
export function signVisitorSocketToken(visitor) {
  return jwt.sign({ sub: visitor.visitorId, sid: visitor.sessionId, purpose: 'visitor-socket' }, process.env.JWT_SECRET, {
    expiresIn: '15m',
  });
}

export function verifyVisitorSocketToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload || payload.purpose !== 'visitor-socket' || !payload.sub || !payload.sid) return null;
    if (!/^[a-f0-9]{16,64}$/i.test(payload.sub) || !/^[a-f0-9]{16,64}$/i.test(payload.sid)) return null;
    return { visitorId: payload.sub, sessionId: payload.sid };
  } catch (err) {
    return null;
  }
}
