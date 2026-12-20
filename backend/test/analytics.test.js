import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  startDb,
  stopDb,
  resetDb,
  login,
  fresh,
  nextIp,
  clearIntegrationEnv,
} from './helpers.js';
import app from '../src/app.js';
import AnalyticsEvent from '../src/models/AnalyticsEvent.js';
import VisitorSession from '../src/models/VisitorSession.js';
import Project from '../src/models/Project.js';
import Post from '../src/models/Post.js';
import {
  isBotUserAgent,
  deviceFromUa,
  sourceFromReferrer,
  safeReferrer,
} from '../src/lib/analytics.js';
import { verifyVisitorSocketToken } from '../src/middleware/visitor.js';
import { issueVisitorCookieValue, VISITOR_SESSION_TTL_MS } from '../src/lib/cookies.js';
import { setLiveSnapshot } from '../src/lib/realtime.js';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const BOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

before(async () => {
  clearIntegrationEnv();
  await startDb();
});

after(async () => {
  setLiveSnapshot({ online: 0, pages: {} });
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  setLiveSnapshot({ online: 0, pages: {} });
  await resetDb();
});

function visitorSetCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  return cookies.find((cookie) => cookie.startsWith('visitor_token=')) || null;
}

function visitorCookiePair(res) {
  const full = visitorSetCookie(res);
  return full ? full.split(';')[0] : null;
}

function parseVisitorValue(res) {
  const pair = visitorCookiePair(res);
  assert.ok(pair, 'visitor cookie missing');
  const value = pair.slice('visitor_token='.length);
  const [visitorId, sessionId, issuedAt, signature] = value.split('.');
  return { visitorId, sessionId, issuedAt: Number(issuedAt), signature, value };
}

async function waitFor(fn, { timeout = 2000, interval = 20 } = {}) {
  const start = Date.now();
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const value = await fn();
    if (value) return value;
    if (Date.now() - start > timeout) throw new Error('Timed out waiting for condition');
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

async function eventRequest(body, { cookie, ip = nextIp(), ua = BROWSER_UA, referer } = {}) {
  let req = request(app).post('/api/analytics/events').set('X-Forwarded-For', ip).set('User-Agent', ua);
  if (cookie) req = req.set('Cookie', cookie);
  if (referer) req = req.set('Referer', referer);
  return req.send(body);
}

// ---------------------------------------------------------------------------
// Session endpoint: server-issued anonymous identity
// ---------------------------------------------------------------------------

test('GET /api/analytics/session issues an httpOnly signed visitor cookie and a matching socket token', async () => {
  const res = await request(app).get('/api/analytics/session').set('User-Agent', BROWSER_UA).set('X-Forwarded-For', nextIp());
  assert.equal(res.status, 200);
  assert.equal(res.body.isNewVisitor, true);
  assert.equal(res.body.isNewSession, true);
  assert.match(res.body.socketToken, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

  const full = visitorSetCookie(res);
  assert.ok(full);
  assert.match(full, /HttpOnly/i);
  assert.match(full, /SameSite=Lax/i);
  assert.match(full, /Path=\//i);
  assert.match(full, /Max-Age=31536000/i);

  const { visitorId, sessionId, signature } = parseVisitorValue(res);
  assert.match(visitorId, /^[a-f0-9]{32}$/);
  assert.match(sessionId, /^[a-f0-9]{32}$/);
  assert.match(signature, /^[a-f0-9]{64}$/);

  const claims = verifyVisitorSocketToken(res.body.socketToken);
  assert.deepEqual(claims, { visitorId, sessionId });

  const profile = await VisitorSession.findOne({ visitorId });
  assert.ok(profile);
  assert.equal(profile.sessionCount, 1);
  assert.equal(profile.sessions.length, 1);
  assert.equal(profile.sessions[0].sessionId, sessionId);
  assert.equal(profile.firstDevice, 'desktop');
  assert.equal(profile.firstSource, 'direct');
  assert.equal(profile.sessions[0].pageviews, 0);
  assert.equal(profile.sessions[0].events, 0);
});

test('repeating the session call reuses the same visitor and session without re-issuing the cookie', async () => {
  const first = await request(app).get('/api/analytics/session').set('User-Agent', BROWSER_UA).set('X-Forwarded-For', nextIp());
  const cookie = visitorCookiePair(first);
  const ids = parseVisitorValue(first);

  const second = await request(app)
    .get('/api/analytics/session')
    .set('User-Agent', BROWSER_UA)
    .set('X-Forwarded-For', nextIp())
    .set('Cookie', cookie);
  assert.equal(second.status, 200);
  assert.equal(second.body.isNewVisitor, false);
  assert.equal(second.body.isNewSession, false);
  assert.equal(visitorSetCookie(second), null, 'no new cookie should be issued for an existing session');
  assert.deepEqual(verifyVisitorSocketToken(second.body.socketToken), {
    visitorId: ids.visitorId,
    sessionId: ids.sessionId,
  });

  assert.equal(await VisitorSession.countDocuments(), 1);
  const profile = await VisitorSession.findOne({ visitorId: ids.visitorId });
  assert.equal(profile.sessionCount, 1);
  assert.equal(profile.sessions.length, 1);
});

test('a tampered visitor cookie is rejected and gets a brand new visitor identity', async () => {
  const first = await request(app).get('/api/analytics/session').set('User-Agent', BROWSER_UA).set('X-Forwarded-For', nextIp());
  const cookie = visitorCookiePair(first);
  const original = parseVisitorValue(first);
  const tampered = cookie.replace(/.$/, (char) => (char === 'a' ? 'b' : 'a'));

  const res = await request(app)
    .get('/api/analytics/session')
    .set('User-Agent', BROWSER_UA)
    .set('X-Forwarded-For', nextIp())
    .set('Cookie', tampered);
  assert.equal(res.status, 200);
  assert.equal(res.body.isNewVisitor, true);
  assert.equal(res.body.isNewSession, true);
  const freshValue = parseVisitorValue(res);
  assert.notEqual(freshValue.visitorId, original.visitorId);
  // Changing only the signature of a forged payload also fails.
  const forged = original.visitorId + '.' + original.sessionId + '.' + original.issuedAt + '.' + '0'.repeat(64);
  const forgedRes = await request(app)
    .get('/api/analytics/session')
    .set('User-Agent', BROWSER_UA)
    .set('X-Forwarded-For', nextIp())
    .set('Cookie', 'visitor_token=' + forged);
  assert.equal(forgedRes.body.isNewVisitor, true);
  assert.notEqual(parseVisitorValue(forgedRes).visitorId, original.visitorId);
  assert.equal(await VisitorSession.countDocuments(), 3);
});

test('an expired session on a valid visitor cookie keeps the visitor but rotates the session', async () => {
  const visitorId = 'a'.repeat(32);
  const sessionId = 'b'.repeat(32);
  const oldIssuedAt = Date.now() - (VISITOR_SESSION_TTL_MS + 5000);
  const oldCookie = 'visitor_token=' + issueVisitorCookieValue(visitorId, sessionId, oldIssuedAt);
  await VisitorSession.create({
    visitorId,
    sessionCount: 1,
    sessions: [{ sessionId, startedAt: new Date(oldIssuedAt), lastSeenAt: new Date(oldIssuedAt) }],
    firstSeenAt: new Date(oldIssuedAt),
    lastSeenAt: new Date(oldIssuedAt),
  });

  const res = await request(app)
    .get('/api/analytics/session')
    .set('User-Agent', BROWSER_UA)
    .set('X-Forwarded-For', nextIp())
    .set('Cookie', oldCookie);
  assert.equal(res.status, 200);
  assert.equal(res.body.isNewVisitor, false);
  assert.equal(res.body.isNewSession, true);

  const setCookie = visitorSetCookie(res);
  assert.ok(setCookie, 'a refreshed cookie must be issued for the new session');
  const rotated = parseVisitorValue(res);
  assert.equal(rotated.visitorId, visitorId);
  assert.notEqual(rotated.sessionId, sessionId);
  assert.deepEqual(verifyVisitorSocketToken(res.body.socketToken), {
    visitorId,
    sessionId: rotated.sessionId,
  });

  const profile = await VisitorSession.findOne({ visitorId });
  assert.equal(profile.sessionCount, 2);
  assert.equal(profile.sessions.length, 2);
  assert.deepEqual(profile.sessions.map((s) => s.sessionId), [sessionId, rotated.sessionId]);
});

test('another site cannot read the visitor cookie and a bad socket token is rejected', async () => {
  const res = await request(app).get('/api/analytics/session').set('User-Agent', BROWSER_UA).set('X-Forwarded-For', nextIp());
  const full = visitorSetCookie(res);
  assert.match(full, /HttpOnly/i);
  // The visitor socket token is a JWT that carries no admin role.
  const claims = verifyVisitorSocketToken(res.body.socketToken);
  assert.ok(claims);
  assert.equal(claims.purpose, undefined);
  assert.equal(verifyVisitorSocketToken('not.a.token'), null);
  assert.equal(verifyVisitorSocketToken(''), null);
  assert.equal(verifyVisitorSocketToken(null), null);
});

// ---------------------------------------------------------------------------
// Event ingestion
// ---------------------------------------------------------------------------

test('pageviews use the signed cookie identity, clean the path, record source/device and dedupe repeats', async () => {
  const ip = nextIp();
  const first = await eventRequest({ type: 'pageview', path: '/projects?ref=hero#top' }, { ip });
  assert.equal(first.status, 202);
  assert.deepEqual(first.body, { ok: true });
  const cookie = visitorCookiePair(first);
  const ids = parseVisitorValue(first);

  const events = await AnalyticsEvent.find({});
  assert.equal(events.length, 1);
  const event = events[0];
  assert.equal(event.type, 'pageview');
  assert.equal(event.path, '/projects');
  assert.equal(event.visitorId, ids.visitorId);
  assert.equal(event.sessionId, ids.sessionId);
  assert.equal(event.source, 'direct');
  assert.equal(event.referrer, '');
  assert.equal(event.device, 'desktop');
  assert.equal(event.label, '');

  // No raw IP address or user agent string is persisted on the event.
  const plain = event.toObject();
  assert.equal('ip' in plain, false);
  assert.equal('ipHash' in plain, false);
  assert.equal('userAgent' in plain, false);
  assert.equal(JSON.stringify(plain).includes(ip), false);

  // Same visitor + session + path in the same window is deduped.
  const repeat = await eventRequest({ type: 'pageview', path: '/projects' }, { cookie });
  assert.equal(repeat.status, 202);
  assert.equal(await AnalyticsEvent.countDocuments(), 1);

  // A different path is a new pageview.
  const other = await eventRequest({ type: 'pageview', path: '/contact' }, { cookie });
  assert.equal(other.status, 202);
  assert.equal(await AnalyticsEvent.countDocuments(), 2);

  // The visitor profile aggregates the pageviews on the current session.
  const profile = await VisitorSession.findOne({ visitorId: ids.visitorId });
  assert.equal(profile.totalEvents, 2);
  assert.equal(profile.totalPageviews, 2);
  assert.equal(profile.sessions[0].pageviews, 2);
  assert.equal(profile.sessions[0].events, 2);
});

test('paths without a leading slash and query strings are normalised before storage', async () => {
  const res = await eventRequest({ type: 'pageview', path: 'https://evil.example/phish' });
  assert.equal(res.status, 202);
  const event = await AnalyticsEvent.findOne({});
  assert.equal(event.path, '/');
});

test('bot traffic is acknowledged but never stored and never receives a visitor cookie', async () => {
  const res = await eventRequest({ type: 'pageview', path: '/' }, { ua: BOT_UA });
  assert.equal(res.status, 202);
  assert.deepEqual(res.body, { ok: true, excluded: 'bot' });
  assert.equal(visitorSetCookie(res), null);
  assert.equal(await AnalyticsEvent.countDocuments(), 0);
  assert.equal(await VisitorSession.countDocuments(), 0);
});

test('requests carrying an admin session cookie are excluded from analytics', async () => {
  const session = await login(app);
  const res = await request(app)
    .post('/api/analytics/events')
    .set('X-Forwarded-For', nextIp())
    .set('User-Agent', BROWSER_UA)
    .set('Cookie', session.cookieHeader)
    .send({ type: 'pageview', path: '/projects' });
  assert.equal(res.status, 202);
  assert.deepEqual(res.body, { ok: true, excluded: 'admin' });
  assert.equal(await AnalyticsEvent.countDocuments(), 0);

  // Even a forged admin-looking cookie value does not crash the exclusion check; it is
  // simply treated as a normal visitor cookie.
  const forged = await request(app)
    .post('/api/analytics/events')
    .set('X-Forwarded-For', nextIp())
    .set('User-Agent', BROWSER_UA)
    .set('Cookie', 'token=not-a-jwt')
    .send({ type: 'pageview', path: '/' });
  assert.equal(forged.status, 202);
  assert.deepEqual(forged.body, { ok: true });
  assert.equal(await AnalyticsEvent.countDocuments(), 1);
});

test('client-supplied visitor or session ids are ignored in favour of the server cookie', async () => {
  const res = await eventRequest({
    type: 'pageview',
    path: '/',
    visitorId: 'deadbeef'.repeat(4),
    sessionId: 'cafebabe'.repeat(4),
  });
  assert.equal(res.status, 202);
  const ids = parseVisitorValue(res);
  const event = await AnalyticsEvent.findOne({});
  assert.equal(event.visitorId, ids.visitorId);
  assert.equal(event.sessionId, ids.sessionId);
  assert.notEqual(event.visitorId, 'deadbeef'.repeat(4));
  assert.notEqual(event.sessionId, 'cafebabe'.repeat(4));
});

test('invalid event payloads are rejected with 400 and nothing is stored', async () => {
  const unknown = await eventRequest({ type: 'definitely_not_an_event', path: '/' });
  assert.equal(unknown.status, 400);
  assert.match(unknown.body.error, /Invalid input|Invalid/i);

  const missing = await eventRequest({});
  assert.equal(missing.status, 400);

  const badProjectId = await eventRequest({ type: 'project_view', projectId: 'not-an-object-id' });
  assert.equal(badProjectId.status, 400);

  const tooLongPath = await eventRequest({ type: 'pageview', path: '/' + 'x'.repeat(250) });
  assert.equal(tooLongPath.status, 400);

  assert.equal(await AnalyticsEvent.countDocuments(), 0);
  assert.equal(await VisitorSession.countDocuments(), 0);
});

test('project views increment the project counter once per visitor session', async () => {
  const project = await Project.create({
    title: 'Alpha Project',
    slug: 'alpha-project',
    description: 'A project used to verify view tracking.',
    published: true,
  });

  const first = await eventRequest({ type: 'project_view', projectId: project.id, path: '/projects' });
  assert.equal(first.status, 202);
  const cookie = visitorCookiePair(first);

  await waitFor(async () => (await Project.findById(project._id)).views === 1);

  const repeat = await eventRequest({ type: 'project_view', projectId: project.id, path: '/projects' }, { cookie });
  assert.equal(repeat.status, 202);
  // Give the fire-and-forget increment a moment to run; it must not happen.
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal((await Project.findById(project._id)).views, 1);

  const events = await AnalyticsEvent.find({ type: 'project_view' });
  assert.equal(events.length, 1);
  assert.equal(String(events[0].projectId), project.id);
  assert.equal(events[0].path, '/projects');
});

test('blog views increment the post counter once per visitor session', async () => {
  const post = await Post.create({
    title: 'Beta Post',
    slug: 'beta-post',
    excerpt: 'Excerpt',
    content: 'Content',
    published: true,
  });

  const first = await eventRequest({ type: 'blog_view', postId: post.id, path: '/blog/beta-post' });
  assert.equal(first.status, 202);
  const cookie = visitorCookiePair(first);
  await waitFor(async () => (await Post.findById(post._id)).views === 1);

  const repeat = await eventRequest({ type: 'blog_view', postId: post.id, path: '/blog/beta-post' }, { cookie });
  assert.equal(repeat.status, 202);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal((await Post.findById(post._id)).views, 1);

  const events = await AnalyticsEvent.find({ type: 'blog_view' });
  assert.equal(events.length, 1);
  assert.equal(String(events[0].postId), post.id);

  // Without an id the event is stored (type-only) but no post counter changes and dedupe does not apply.
  const anonymousView = await eventRequest({ type: 'blog_view', path: '/blog' }, { cookie });
  assert.equal(anonymousView.status, 202);
  assert.equal(await AnalyticsEvent.countDocuments({ type: 'blog_view' }), 2);
  assert.equal((await Post.findById(post._id)).views, 1);
});

test('click, download and booking-click events are stored with sanitised labels', async () => {
  const seed = await eventRequest({ type: 'pageview', path: '/' });
  const cookie = visitorCookiePair(seed);

  const clicks = [
    ['github_click', 'GitHub profile'],
    ['resume_download', 'Download resume'],
    ['booking_click', 'Book a call'],
    ['click', 'Hire me'],
    ['external_click', 'LinkedIn'],
    ['project_click', 'Project card'],
  ];
  for (const [type, label] of clicks) {
    const res = await eventRequest({ type, label, path: '/contact' }, { cookie });
    assert.equal(res.status, 202, type + ' should be accepted');
  }

  const stored = await AnalyticsEvent.find({ type: { $in: clicks.map((c) => c[0]) } });
  assert.equal(stored.length, clicks.length);
  for (const [type, label] of clicks) {
    const doc = stored.find((item) => item.type === type);
    assert.ok(doc, 'missing ' + type);
    assert.equal(doc.label, label);
    assert.equal(doc.path, '/contact');
  }

  // Control characters are stripped from labels.
  const dirty = await eventRequest({ type: 'click', label: 'Hello\u0000world', path: '/contact' }, { cookie });
  assert.equal(dirty.status, 202);
  const cleaned = await AnalyticsEvent.findOne({ label: /Hello/ });
  assert.equal(cleaned.label, 'Hello world');
});

// ---------------------------------------------------------------------------
// Summary aggregation
// ---------------------------------------------------------------------------

test('GET /api/analytics/summary requires authentication and validates its date range', async () => {
  const anon = await request(app).get('/api/analytics/summary');
  assert.equal(anon.status, 401);

  const session = await login(app);
  const get = (url) => session.auth(request(app).get(url), { csrf: false });

  const badFrom = await get('/api/analytics/summary?from=not-a-date');
  assert.equal(badFrom.status, 400);
  assert.match(badFrom.body.error, /valid dates/i);

  const badTo = await get('/api/analytics/summary?to=2026-13-99');
  assert.equal(badTo.status, 400);

  const reversed = await get('/api/analytics/summary?from=2026-02-10&to=2026-02-01');
  assert.equal(reversed.status, 400);
  assert.match(reversed.body.error, /start date must be before/i);

  const tooWide = await get('/api/analytics/summary?from=2024-01-01&to=2026-01-01');
  assert.equal(tooWide.status, 400);
  assert.match(tooWide.body.error, /366 days/);
});

test('summary aggregates unique visitors, pageviews, clicks, top content, sources, devices and zero-filled series', async () => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  const yesterdayNoon = new Date(Date.UTC(y, m, d - 1, 12, 0, 0));
  const todayKey = now.toISOString().slice(0, 10);
  const yesterdayKey = yesterdayNoon.toISOString().slice(0, 10);

  const project = await Project.create({
    title: 'Alpha Project',
    slug: 'alpha-project',
    description: 'Project for aggregation tests.',
    published: true,
  });
  const post = await Post.create({
    title: 'Beta Post',
    slug: 'beta-post',
    excerpt: 'Excerpt',
    content: 'Content',
    published: true,
  });

  const a = 'a'.repeat(24);
  const b = 'b'.repeat(24);
  const c = 'c'.repeat(24);

  function ev(doc) {
    return {
      device: 'desktop',
      source: 'github',
      referrer: '',
      label: '',
      createdAt: now,
      ...doc,
    };
  }

  await AnalyticsEvent.create([
    // Visitor A, session s1 (today, desktop, github)
    ev({ type: 'pageview', path: '/projects', visitorId: a, sessionId: 's1' }),
    ev({ type: 'pageview', path: '/', visitorId: a, sessionId: 's1' }),
    ev({ type: 'click', path: '/contact', label: 'Hire me', visitorId: a, sessionId: 's1' }),
    // Visitor B, session s2 (today, mobile, direct)
    ev({ type: 'pageview', path: '/projects', visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'project_view', path: '/projects', projectId: project._id, visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'project_view', path: '/projects', projectId: project._id, visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'blog_view', path: '/blog/beta-post', postId: post._id, visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'github_click', label: 'GitHub', visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'resume_download', label: 'Download resume', visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'booking_click', label: 'Book a call', visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'booking_created', meta: { uid: 'cal-1' }, visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    ev({ type: 'booking_cancelled', meta: { uid: 'cal-1' }, visitorId: b, sessionId: 's2', device: 'mobile', source: 'direct' }),
    // Visitor C, session s3 (today, desktop, google)
    ev({ type: 'pageview', path: '/projects', visitorId: c, sessionId: 's3', source: 'google' }),
    ev({ type: 'contact_submit', path: '/contact', visitorId: c, sessionId: 's3', source: 'google' }),
    // Visitor A returned yesterday, session s0
    ev({ type: 'pageview', path: '/projects', visitorId: a, sessionId: 's0', createdAt: yesterdayNoon }),
  ]);

  await VisitorSession.create([
    {
      visitorId: a,
      sessionCount: 3,
      firstSeenAt: new Date(now.getTime() - 10 * 86400000),
      lastSeenAt: now,
      sessions: [{ sessionId: 's1', startedAt: now, lastSeenAt: now }],
    },
    {
      visitorId: b,
      sessionCount: 1,
      firstSeenAt: now,
      lastSeenAt: now,
      sessions: [{ sessionId: 's2', startedAt: now, lastSeenAt: now }],
    },
  ]);

  setLiveSnapshot({ online: 2, pages: { '/projects': 2 } });

  const session = await login(app);
  const res = await session.auth(
    request(app).get('/api/analytics/summary?from=' + yesterdayKey + '&to=' + todayKey),
    { csrf: false }
  );
  assert.equal(res.status, 200);
  const body = res.body;

  assert.equal(body.range.timezone, 'UTC');
  assert.equal(body.range.sameDay, false);
  assert.deepEqual(body.live, { online: 2, pages: { '/projects': 2 } });

  assert.equal(body.overview.events, 15);
  assert.equal(body.overview.pageviews, 5);
  assert.equal(body.overview.uniqueVisitors, 3);
  assert.equal(body.overview.sessions, 4);
  assert.equal(body.overview.visitorProfiles, 2);
  assert.equal(body.overview.returningVisitors, 1);
  assert.equal(body.overview.newVisitors, 1);
  assert.equal(body.overview.contactSubmits, 1);
  assert.equal(body.overview.resumeDownloads, 1);
  assert.equal(body.overview.githubClicks, 1);
  assert.equal(body.overview.projectViews, 2);
  assert.equal(body.overview.blogViews, 1);
  assert.equal(body.overview.bookingClicks, 1);
  assert.equal(body.overview.bookings, 1);
  assert.equal(body.overview.bookingsCancelled, 1);
  assert.equal(body.overview.bookingsRescheduled, 0);
  assert.equal(body.overview.bookingConversionRate, 100);

  assert.equal(body.series.length, 2);
  assert.deepEqual(body.series[0], {
    date: yesterdayKey,
    pageviews: 1,
    events: 1,
    uniqueVisitors: 1,
    sessions: 1,
    bookings: 0,
    contactSubmits: 0,
    resumeDownloads: 0,
  });
  assert.deepEqual(body.series[1], {
    date: todayKey,
    pageviews: 4,
    events: 14,
    uniqueVisitors: 3,
    sessions: 3,
    bookings: 1,
    contactSubmits: 1,
    resumeDownloads: 1,
  });

  assert.deepEqual(body.topPages, [
    { label: '/projects', count: 4 },
    { label: '/', count: 1 },
  ]);

  const clicks = Object.fromEntries(body.topClicks.map((row) => [row.label, row.count]));
  assert.deepEqual(clicks, { 'Hire me': 1, GitHub: 1, 'Download resume': 1, 'Book a call': 1 });

  assert.equal(body.topProjects.length, 1);
  assert.equal(body.topProjects[0].id, project.id);
  assert.equal(body.topProjects[0].title, 'Alpha Project');
  assert.equal(body.topProjects[0].views, 2);

  assert.equal(body.topPosts.length, 1);
  assert.equal(body.topPosts[0].id, post.id);
  assert.equal(body.topPosts[0].title, 'Beta Post');
  assert.equal(body.topPosts[0].slug, 'beta-post');
  assert.equal(body.topPosts[0].views, 1);

  const sources = Object.fromEntries(body.sources.map((row) => [row.label, row.count]));
  assert.deepEqual(sources, { github: 3, direct: 1, google: 1 });

  const devices = Object.fromEntries(body.devices.map((row) => [row.label, row.count]));
  assert.deepEqual(devices, { desktop: 6, mobile: 9 });

  const types = Object.fromEntries(body.eventTypes.map((row) => [row.label, row.count]));
  assert.equal(types.pageview, 5);
  assert.equal(types.project_view, 2);
  assert.equal(types.booking_created, 1);
  // eventTypes are sorted by count descending.
  assert.equal(body.eventTypes[0].label, 'pageview');
  assert.equal(body.eventTypes[0].count, 5);

  // A same-day query returns a single series point.
  const sameDay = await session.auth(request(app).get('/api/analytics/summary?from=' + todayKey + '&to=' + todayKey), { csrf: false });
  assert.equal(sameDay.status, 200);
  assert.equal(sameDay.body.range.sameDay, true);
  assert.equal(sameDay.body.series.length, 1);
  assert.equal(sameDay.body.series[0].date, todayKey);
  assert.equal(sameDay.body.overview.pageviews, 4);

  // Omitting the range defaults to the last 30 calendar days ending today.
  const defaultRange = await session.auth(request(app).get('/api/analytics/summary'), { csrf: false });
  assert.equal(defaultRange.status, 200);
  assert.equal(defaultRange.body.series.length, 30);
  assert.equal(defaultRange.body.overview.pageviews, 5);
  assert.equal(defaultRange.body.series[defaultRange.body.series.length - 1].date, todayKey);
});

test('an empty date range returns honest zeros and null conversion rate, never invented values', async () => {
  const session = await login(app);
  const res = await session.auth(request(app).get('/api/analytics/summary?from=2020-01-01&to=2020-01-03'), { csrf: false });
  assert.equal(res.status, 200);
  const body = res.body;

  assert.equal(body.series.length, 3);
  for (const point of body.series) {
    assert.equal(point.pageviews, 0);
    assert.equal(point.events, 0);
    assert.equal(point.uniqueVisitors, 0);
  }
  assert.equal(body.overview.events, 0);
  assert.equal(body.overview.uniqueVisitors, 0);
  assert.equal(body.overview.pageviews, 0);
  assert.equal(body.overview.bookingClicks, 0);
  assert.equal(body.overview.bookings, 0);
  assert.equal(body.overview.bookingConversionRate, null);
  assert.deepEqual(body.topPages, []);
  assert.deepEqual(body.topClicks, []);
  assert.deepEqual(body.topProjects, []);
  assert.deepEqual(body.topPosts, []);
  assert.deepEqual(body.sources, []);
  assert.deepEqual(body.devices, []);
  assert.deepEqual(body.eventTypes, []);
  assert.deepEqual(body.live, { online: 0, pages: {} });
});

test('events outside the requested range are excluded from every metric', async () => {
  const now = new Date();
  await AnalyticsEvent.create({ type: 'pageview', path: '/', visitorId: 'a'.repeat(24), sessionId: 's1', createdAt: now });
  await AnalyticsEvent.create({
    type: 'pageview',
    path: '/',
    visitorId: 'a'.repeat(24),
    sessionId: 's0',
    createdAt: new Date(now.getTime() - 10 * 86400000),
  });
  const todayKey = now.toISOString().slice(0, 10);
  const session = await login(app);
  const res = await session.auth(request(app).get('/api/analytics/summary?from=' + todayKey + '&to=' + todayKey), { csrf: false });
  assert.equal(res.status, 200);
  assert.equal(res.body.overview.pageviews, 1);
  assert.equal(res.body.overview.sessions, 1);
});

// ---------------------------------------------------------------------------
// Pure analytics helpers
// ---------------------------------------------------------------------------

test('isBotUserAgent detects common crawlers and automation clients', () => {
  for (const ua of [
    BOT_UA,
    'curl/8.4.0',
    'Wget/1.21.4',
    'python-requests/2.31.0',
    'Go-http-client/2.0',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/120.0',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'facebookexternalhit/1.1',
    'Mozilla/5.0 (compatible; AhrefsBot/7.0)',
  ]) {
    assert.equal(isBotUserAgent(ua), true, 'expected bot: ' + ua);
  }
  assert.equal(isBotUserAgent(BROWSER_UA), false);
  assert.equal(isBotUserAgent(MOBILE_UA), false);
  assert.equal(isBotUserAgent(''), false);
  assert.equal(isBotUserAgent(undefined), false);
});

test('deviceFromUa classifies desktop, mobile, tablet and unknown clients', () => {
  assert.equal(deviceFromUa(BROWSER_UA), 'desktop');
  assert.equal(deviceFromUa('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15'), 'desktop');
  assert.equal(deviceFromUa('Mozilla/5.0 (X11; Linux x86_64) Firefox/120.0'), 'desktop');
  assert.equal(deviceFromUa(MOBILE_UA), 'mobile');
  assert.equal(deviceFromUa('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'), 'mobile');
  assert.equal(deviceFromUa('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/604.1'), 'tablet');
  assert.equal(deviceFromUa('Mozilla/5.0 (Linux; Android 12; SM-X700) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'), 'tablet');
  assert.equal(deviceFromUa(''), 'other');
  assert.equal(deviceFromUa(undefined), 'other');
  assert.equal(deviceFromUa('CustomAgent/1.0'), 'other');
});

test('sourceFromReferrer maps known referrers, internal traffic and unknown hosts', () => {
  assert.equal(sourceFromReferrer('', 'example.com'), 'direct');
  assert.equal(sourceFromReferrer('not a url', 'example.com'), 'direct');
  assert.equal(sourceFromReferrer('https://www.example.com/blog', 'example.com'), 'internal');
  assert.equal(sourceFromReferrer('https://example.com/', 'www.example.com'), 'internal');
  assert.equal(sourceFromReferrer('https://github.com/user/repo', 'example.com'), 'github');
  assert.equal(sourceFromReferrer('https://www.github.com/user/repo', 'example.com'), 'github');
  assert.equal(sourceFromReferrer('https://gist.github.com/user/123', 'example.com'), 'github');
  assert.equal(sourceFromReferrer('https://www.linkedin.com/in/someone', 'example.com'), 'linkedin');
  assert.equal(sourceFromReferrer('https://x.com/user', 'example.com'), 'x');
  assert.equal(sourceFromReferrer('https://twitter.com/user', 'example.com'), 'x');
  assert.equal(sourceFromReferrer('https://www.google.com/search?q=dev', 'example.com'), 'google');
  assert.equal(sourceFromReferrer('https://www.google.co.uk/', 'example.com'), 'google');
  assert.equal(sourceFromReferrer('https://www.bing.com/search?q=dev', 'example.com'), 'bing');
  assert.equal(sourceFromReferrer('https://duckduckgo.com/?q=dev', 'example.com'), 'duckduckgo');
  assert.equal(sourceFromReferrer('https://www.facebook.com/', 'example.com'), 'facebook');
  assert.equal(sourceFromReferrer('https://www.instagram.com/', 'example.com'), 'instagram');
  assert.equal(sourceFromReferrer('https://www.reddit.com/r/dev', 'example.com'), 'reddit');
  assert.equal(sourceFromReferrer('https://www.youtube.com/watch?v=1', 'example.com'), 'youtube');
  assert.equal(sourceFromReferrer('https://cal.com/miguel/intro', 'example.com'), 'cal');
  assert.equal(sourceFromReferrer('https://app.cal.com/booking', 'example.com'), 'cal');
  assert.equal(sourceFromReferrer('https://news.ycombinator.com/item?id=1', 'example.com'), 'news.ycombinator.com');
});

test('safeReferrer keeps only hostname and path, drops queries and internal referrers', () => {
  assert.equal(safeReferrer('', 'example.com'), '');
  assert.equal(safeReferrer(undefined, 'example.com'), '');
  assert.equal(safeReferrer('not a url', 'example.com'), '');
  assert.equal(safeReferrer('https://example.com/blog', 'example.com'), '');
  assert.equal(safeReferrer('https://www.example.com/blog', 'www.example.com'), '');
  assert.equal(safeReferrer('https://github.com/user/repo?tab=readme#top', 'example.com'), 'github.com/user/repo');
  assert.equal(safeReferrer('https://www.google.com/search?q=secret', 'example.com'), 'www.google.com/search');
  const long = safeReferrer('https://example.org/' + 'a'.repeat(500), 'example.com');
  assert.equal(long.length, 200);
  assert.equal(long.startsWith('example.org/'), true);
});
