import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';
import {
  startDb,
  stopDb,
  resetDb,
  login,
  nextIp,
  clearIntegrationEnv,
  DEFAULT_PASSWORD,
} from './helpers.js';
import app from '../src/app.js';
import ChatSession from '../src/models/ChatSession.js';
import Notification from '../src/models/Notification.js';
import { initSockets } from '../src/sockets/index.js';
import { allowedOrigins } from '../src/lib/origins.js';
import { signVisitorSocketToken } from '../src/middleware/visitor.js';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

let server = null;
let io = null;
let url = '';
let clients = [];

before(async () => {
  clearIntegrationEnv();
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  await resetDb();
  server = http.createServer(app);
  io = initSockets(server, app, allowedOrigins());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port;
  clients = [];
});

afterEach(async () => {
  for (const client of clients) {
    client.removeAllListeners();
    client.disconnect();
  }
  clients = [];
  await new Promise((resolve) => io.close(() => resolve()));
  if (server.listening) {
    await new Promise((resolve) => server.close(() => resolve()));
  }
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function waitFor(fn, { timeout = 4000, interval = 20 } = {}) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    (async function poll() {
      try {
        const value = await fn();
        if (value) return resolve(value);
        if (Date.now() - started > timeout) return reject(new Error('Timed out waiting for condition'));
        setTimeout(poll, interval);
      } catch (err) {
        reject(err);
      }
    })();
  });
}

function nextEvent(socket, event, { timeout = 3000, filter } = {}) {
  return new Promise((resolve, reject) => {
    function handler(payload) {
      if (filter && !filter(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    }
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error('Timed out waiting for event: ' + event));
    }, timeout);
    socket.on(event, handler);
  });
}

function connectSocket(token, { onConnect, headers, transports = ['websocket'] } = {}) {
  const options = {
    auth: token === undefined ? {} : { token },
    transports,
    reconnection: false,
    forceNew: true,
    timeout: 4000,
  };
  if (headers) options.extraHeaders = headers;
  const socket = ioClient(url, options);
  clients.push(socket);
  return new Promise((resolve, reject) => {
    if (onConnect) onConnect(socket);
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => {
      socket.close();
      reject(err);
    });
  });
}

function emitAck(socket, event, payload, { timeout = 3000 } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for ack: ' + event)), timeout);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

async function visitorAuth() {
  const res = await request(app)
    .get('/api/analytics/session')
    .set('User-Agent', BROWSER_UA)
    .set('X-Forwarded-For', nextIp());
  assert.equal(res.status, 200);
  const pair = (res.headers['set-cookie'] || [])
    .find((cookie) => cookie.startsWith('visitor_token='))
    .split(';')[0];
  const [visitorId, sessionId] = pair.slice('visitor_token='.length).split('.');
  return { token: res.body.socketToken, cookie: pair, visitorId, sessionId };
}

async function adminAuth() {
  const session = await login(app);
  const res = await session.auth(request(app).get('/api/auth/socket-token'), { csrf: false });
  assert.equal(res.status, 200);
  return { session, token: res.body.token };
}

async function connectVisitor(extra = {}) {
  const auth = await visitorAuth();
  const presence = [];
  const socket = await connectSocket(auth.token, {
    ...extra,
    onConnect(s) {
      s.on('admin:presence', (payload) => presence.push(payload));
    },
  });
  await waitFor(() => presence.length > 0);
  return { ...auth, socket, presence };
}

async function connectAdmin(extra = {}) {
  const auth = await adminAuth();
  const live = [];
  const states = [];
  const presence = [];
  const socket = await connectSocket(auth.token, {
    ...extra,
    onConnect(s) {
      s.on('analytics:live', (payload) => live.push(payload));
      s.on('chat:state', (payload) => states.push(payload));
      s.on('admin:presence', (payload) => presence.push(payload));
    },
  });
  await waitFor(() => live.length > 0 && states.length > 0 && presence.length > 0);
  return { ...auth, socket, live, states, presence };
}

// ---------------------------------------------------------------------------
// Handshake authentication and origin checks
// ---------------------------------------------------------------------------

test('socket connections without a token or with invalid tokens are rejected', async () => {
  await assert.rejects(connectSocket(undefined), /Authentication required/);
  await assert.rejects(connectSocket(''), /Authentication required/);
  await assert.rejects(connectSocket('not-a-jwt'), /Invalid visitor token/);

  // A correctly signed visitor token for a visitor that does not exist in the database.
  const unknown = signVisitorSocketToken({ visitorId: 'a'.repeat(32), sessionId: 'b'.repeat(32) });
  await assert.rejects(connectSocket(unknown), /Unknown visitor/);

  // A visitor token with a bogus purpose is not accepted as either an admin or visitor token.
  const badPurpose = jwt.sign({ sub: 'a'.repeat(32), sid: 'b'.repeat(32), purpose: 'something-else' }, process.env.JWT_SECRET, {
    expiresIn: '5m',
  });
  await assert.rejects(connectSocket(badPurpose), /Invalid visitor token/);

  // An admin socket token for a non-existent admin is rejected.
  const ghostAdmin = jwt.sign(
    { sub: '64b7f0c2a1b2c3d4e5f60718', role: 'admin', sid: 'sid-1', purpose: 'socket', tv: 0 },
    process.env.JWT_SECRET,
    { expiresIn: '2m' }
  );
  await assert.rejects(connectSocket(ghostAdmin), /Session was invalidated/);
});

test('a live admin session cookie JWT cannot be used directly as a socket token', async () => {
  const session = await login(app);
  const rawCookie = session.cookieHeader.split('; ').find((part) => part.startsWith('token=')).slice('token='.length);
  await assert.rejects(connectSocket(rawCookie), /Invalid visitor token/);
});

test('sockets from disallowed origins are rejected while the configured frontend origin is accepted', async () => {
  const auth = await visitorAuth();

  await assert.rejects(
    connectSocket(auth.token, { headers: { Origin: 'https://evil.example' } }),
    /Origin not allowed/
  );
  // Polling transport is rejected by the CORS layer before it ever connects.
  await assert.rejects(
    connectSocket(auth.token, { headers: { Origin: 'https://evil.example' }, transports: ['polling'] }),
    /xhr poll error|Origin not allowed|CORS/i
  );

  const allowed = await connectSocket(auth.token, { headers: { Origin: 'http://localhost:5173' } });
  assert.equal(allowed.connected, true);
});

// ---------------------------------------------------------------------------
// Presence and live analytics
// ---------------------------------------------------------------------------

test('visitor presence, admin presence and the live snapshot are broadcast and updated', async () => {
  // Visitor first: no admin is online yet, so chat presence is false.
  const visitor = await connectVisitor();
  assert.deepEqual(visitor.presence[0], { online: false });

  // Admin connects: receives the initial snapshot and chat state, visitor sees admin come online.
  const visitorPresencePromise = nextEvent(visitor.socket, 'admin:presence', { filter: (p) => p.online === true });
  const admin = await connectAdmin();
  assert.deepEqual(admin.live[0], { online: 1, pages: { '/': 1 } });
  assert.deepEqual(admin.states[0], { online: true });
  assert.deepEqual(admin.presence[0], { online: true });
  assert.deepEqual(await visitorPresencePromise, { online: true });

  // Visitor navigates: the debounced snapshot updates the admin dashboard.
  const moved = nextEvent(admin.socket, 'analytics:live', {
    timeout: 3000,
    filter: (p) => p.online === 1 && p.pages['/blog'] === 1,
  });
  visitor.socket.emit('presence:page', { path: '/blog?tab=1' });
  assert.deepEqual(await moved, { online: 1, pages: { '/blog': 1 } });

  // A second visitor arrives; page:view also updates presence (query strings are stripped).
  const second = await connectVisitor();
  assert.deepEqual(second.presence[0], { online: true });
  const twoOnline = nextEvent(admin.socket, 'analytics:live', {
    timeout: 3000,
    filter: (p) => p.online === 2 && p.pages['/blog'] === 1 && p.pages['/blog/hello-world'] === 1,
  });
  second.socket.emit('page:view', { path: '/blog/hello-world?ref=email' });
  assert.deepEqual(await twoOnline, { online: 2, pages: { '/blog': 1, '/blog/hello-world': 1 } });

  // Paths outside the public route allowlist (including absolute URLs) are normalised to '/'.
  const normalised = nextEvent(admin.socket, 'analytics:live', {
    timeout: 3000,
    filter: (p) => p.online === 2 && p.pages['/'] === 1,
  });
  second.socket.emit('page:view', { path: '/projects?tab=1' });
  assert.deepEqual(await normalised, { online: 2, pages: { '/blog': 1, '/': 1 } });

  // Disconnecting a visitor removes them from the live count and updates the admin.
  const oneAgain = nextEvent(admin.socket, 'analytics:live', { timeout: 3000, filter: (p) => p.online === 1 });
  visitor.socket.disconnect();
  const afterLeave = await oneAgain;
  assert.deepEqual(afterLeave, { online: 1, pages: { '/': 1 } });
});

test('admin can pause accepting chats, which closes chat availability but keeps the dashboard connected', async () => {
  const admin = await connectAdmin();
  const visitor = await connectVisitor();

  assert.equal((await emitAck(visitor.socket, 'chat:start', { name: 'Ada' })).ok, true);
  const closedState = nextEvent(visitor.socket, 'admin:presence', { filter: (p) => p.online === false });
  const adminState = nextEvent(admin.socket, 'chat:state', { filter: (p) => p.online === false });
  admin.socket.emit('chat:accepting', false);
  assert.deepEqual(await closedState, { online: false });
  assert.deepEqual(await adminState, { online: false });

  const second = await connectVisitor();
  assert.deepEqual(second.presence[0], { online: false });
  const offline = await emitAck(second.socket, 'chat:start', { name: 'Grace' });
  assert.deepEqual(offline, { ok: false, error: 'offline' });

  admin.socket.emit('chat:accepting', true);
  await waitFor(async () => (await emitAck(second.socket, 'chat:start', { name: 'Grace' })).ok === true);
  assert.equal(await ChatSession.countDocuments(), 2);
});

// ---------------------------------------------------------------------------
// Visitor chat
// ---------------------------------------------------------------------------

test('visitor chat requires a started conversation and rejects empty text', async () => {
  await connectAdmin();
  const visitor = await connectVisitor();

  const beforeStart = await emitAck(visitor.socket, 'chat:message', { text: 'Hello?' });
  assert.deepEqual(beforeStart, { ok: false, error: 'no-session' });

  const started = await emitAck(visitor.socket, 'chat:start', { name: 'Ada Visitor' });
  assert.deepEqual(started, { ok: true, name: 'Ada Visitor', messages: [], status: 'open' });

  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', { text: '   ' }), { ok: false, error: 'empty' });
  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', { text: '\u0000\u0001' }), { ok: false, error: 'empty' });
  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', {}), { ok: false, error: 'empty' });
  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', { text: 42 }), { ok: false, error: 'empty' });
  // Oversized text is truncated rather than rejected.
  const longText = 'x'.repeat(1500);
  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', { text: longText }), { ok: true });

  const session = await ChatSession.findOne({ visitorId: visitor.visitorId });
  assert.equal(session.messages.length, 1);
  assert.equal(session.messages[0].text.length, 1000);
  assert.equal(session.messages[0].from, 'visitor');
  assert.equal(session.unreadByAdmin, true);
  assert.equal(session.unreadByVisitor, false);
});

test('a visitor message is persisted once, broadcast to the visitor and admin, and creates a notification', async () => {
  const admin = await connectAdmin();
  const visitor = await connectVisitor();
  await emitAck(visitor.socket, 'chat:start', { name: 'Ada Visitor' });
  const session = await ChatSession.findOne({ visitorId: visitor.visitorId });

  const adminEvent = nextEvent(admin.socket, 'chat:message');
  const visitorEvent = nextEvent(visitor.socket, 'chat:message');
  const ack = await emitAck(visitor.socket, 'chat:message', { text: '  Hello\u0000 there, I loved your project!  ' });
  assert.deepEqual(ack, { ok: true });

  const forAdmin = await adminEvent;
  assert.equal(forAdmin.message.from, 'visitor');
  assert.equal(forAdmin.message.text, 'Hello  there, I loved your project!');
  assert.equal(forAdmin.session.id, session.id);
  assert.equal(forAdmin.session.name, 'Ada Visitor');
  assert.equal(forAdmin.session.unreadByAdmin, true);
  assert.equal(forAdmin.session.unreadByVisitor, false);
  assert.equal(forAdmin.session.preview, 'Hello  there, I loved your project!');

  const forVisitor = await visitorEvent;
  assert.equal(forVisitor.sessionId, session.id);
  assert.equal(forVisitor.message.from, 'visitor');
  assert.equal(forVisitor.message.text, forAdmin.message.text);
  assert.ok(forVisitor.message.at);

  const stored = await ChatSession.findById(session._id);
  assert.equal(stored.messages.length, 1);
  assert.equal(stored.messages[0].text, 'Hello  there, I loved your project!');
  assert.equal(stored.lastMessageAt.toISOString(), new Date(forVisitor.message.at).toISOString());

  const notes = await Notification.find({ type: 'chat_message' });
  assert.equal(notes.length, 1);
  assert.equal(notes[0].section, 'chat');
  assert.equal(notes[0].title, 'New chat message from Ada Visitor');
  assert.match(notes[0].body, /Hello {2}there, I loved your project!/);
  assert.equal(notes[0].data.sessionId, session.id);

  // A second message from an already-unread conversation does not create another notification.
  const secondAck = await emitAck(visitor.socket, 'chat:message', { text: 'Second question' });
  assert.deepEqual(secondAck, { ok: true });
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(await Notification.countDocuments({ type: 'chat_message' }), 1);
  assert.equal((await ChatSession.findById(session._id)).messages.length, 2);
});

test('chat:start resumes the same conversation for a verified visitor instead of creating another', async () => {
  await connectAdmin();
  const first = await connectVisitor();
  const firstStart = await emitAck(first.socket, 'chat:start', { name: 'Ada Visitor' });
  assert.equal(firstStart.ok, true);
  await emitAck(first.socket, 'chat:message', { text: 'First message' });

  // A second connection with the same signed visitor token resumes the same thread.
  const otherTab = await connectSocket(first.token);
  const resumed = await emitAck(otherTab, 'chat:start', { name: 'Ignored Name' });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.name, 'Ada Visitor');
  assert.equal(resumed.status, 'open');
  assert.equal(resumed.closed, false);
  assert.equal(resumed.messages.length, 1);
  assert.equal(resumed.messages[0].text, 'First message');
  assert.equal(resumed.messages[0].from, 'visitor');

  assert.equal(await ChatSession.countDocuments({ visitorId: first.visitorId }), 1);
  assert.equal(await ChatSession.countDocuments(), 1);
});

test('a visitor cannot send admin replies and cannot see another visitor conversation', async () => {
  const admin = await connectAdmin();
  const visitorA = await connectVisitor();
  const visitorB = await connectVisitor();
  await emitAck(visitorA.socket, 'chat:start', { name: 'Visitor A' });
  await emitAck(visitorB.socket, 'chat:start', { name: 'Visitor B' });

  const seenByA = [];
  visitorA.socket.on('chat:message', (payload) => seenByA.push(payload));

  // Visitor A tries to emit the admin-only reply event: no handler exists, so no ack arrives.
  await assert.rejects(emitAck(visitorA.socket, 'chat:reply', { sessionId: 'x', text: 'fake admin' }, { timeout: 300 }), /Timed out/);
  const sessionA = await ChatSession.findOne({ visitorId: visitorA.visitorId });
  assert.equal(sessionA.messages.length, 0);

  // Visitor B's message reaches the admin and B, but never A.
  const adminEvent = nextEvent(admin.socket, 'chat:message');
  const bEvent = nextEvent(visitorB.socket, 'chat:message');
  assert.deepEqual(await emitAck(visitorB.socket, 'chat:message', { text: 'Private to B' }), { ok: true });
  const forB = await bEvent;
  assert.equal(forB.message.text, 'Private to B');
  const forAdmin = await adminEvent;
  assert.equal(forAdmin.message.text, 'Private to B');
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(seenByA.length, 0, 'visitor A must not receive visitor B traffic');
});

// ---------------------------------------------------------------------------
// Admin replies
// ---------------------------------------------------------------------------

test('an admin reply is persisted, broadcast to both sides and ignores invalid input', async () => {
  const admin = await connectAdmin();
  const visitor = await connectVisitor();
  await emitAck(visitor.socket, 'chat:start', { name: 'Ada Visitor' });
  const session = await ChatSession.findOne({ visitorId: visitor.visitorId });
  await emitAck(visitor.socket, 'chat:message', { text: 'Are you available for a contract?' });
  await waitFor(async () => (await Notification.countDocuments({ type: 'chat_message' })) === 1);
  await Notification.deleteMany({});

  assert.deepEqual(await emitAck(admin.socket, 'chat:reply', { sessionId: session.id, text: '  ' }), {
    ok: false,
    error: 'empty',
  });
  assert.deepEqual(await emitAck(admin.socket, 'chat:reply', { sessionId: 'not-an-id', text: 'Hi' }), {
    ok: false,
    error: 'no-session',
  });
  assert.deepEqual(await emitAck(admin.socket, 'chat:reply', { text: 'Hi' }), { ok: false, error: 'no-session' });
  assert.deepEqual(
    await emitAck(admin.socket, 'chat:reply', { sessionId: '64b7f0c2a1b2c3d4e5f60718', text: 'Hi' }),
    { ok: false, error: 'no-session' }
  );

  const visitorEvent = nextEvent(visitor.socket, 'chat:message');
  const adminEvent = nextEvent(admin.socket, 'chat:message');
  const ack = await emitAck(admin.socket, 'chat:reply', {
    sessionId: session.id,
    text: 'Hi Ada, yes - happy to talk this week.',
  });
  assert.deepEqual(ack, { ok: true });

  const toVisitor = await visitorEvent;
  assert.equal(toVisitor.sessionId, session.id);
  assert.equal(toVisitor.message.from, 'admin');
  assert.equal(toVisitor.message.text, 'Hi Ada, yes - happy to talk this week.');
  assert.ok(toVisitor.message.at);

  const toAdmins = await adminEvent;
  assert.equal(toAdmins.message.from, 'admin');
  assert.equal(toAdmins.session.id, session.id);
  assert.equal(toAdmins.session.unreadByAdmin, false);
  assert.equal(toAdmins.session.unreadByVisitor, true);

  const stored = await ChatSession.findById(session._id);
  assert.equal(stored.messages.length, 2);
  assert.equal(stored.messages[1].from, 'admin');
  assert.equal(stored.messages[1].text, 'Hi Ada, yes - happy to talk this week.');
  assert.equal(stored.unreadByAdmin, false);
  assert.equal(stored.unreadByVisitor, true);

  // Admin replies do not create visitor-message notifications.
  assert.equal(await Notification.countDocuments({ type: 'chat_message' }), 0);
});

test('admin reply rate limit stops a flood of replies per socket', async () => {
  const admin = await connectAdmin();
  const visitor = await connectVisitor();
  await emitAck(visitor.socket, 'chat:start', { name: 'Ada Visitor' });
  const session = await ChatSession.findOne({ visitorId: visitor.visitorId });

  for (let i = 0; i < 30; i += 1) {
    const ack = await emitAck(admin.socket, 'chat:reply', { sessionId: session.id, text: 'Reply ' + i });
    assert.deepEqual(ack, { ok: true }, 'reply ' + i + ' should be accepted');
  }
  const blocked = await emitAck(admin.socket, 'chat:reply', { sessionId: session.id, text: 'One too many' });
  assert.deepEqual(blocked, { ok: false, error: 'slow-down' });

  const stored = await ChatSession.findById(session._id);
  assert.equal(stored.messages.length, 30);
});

test('visitor messages are rate limited to 25 per minute per verified visitor', async () => {
  await connectAdmin();
  const visitor = await connectVisitor();
  await emitAck(visitor.socket, 'chat:start', { name: 'Chatty Visitor' });

  for (let i = 0; i < 25; i += 1) {
    const ack = await emitAck(visitor.socket, 'chat:message', { text: 'Message ' + i });
    assert.deepEqual(ack, { ok: true }, 'message ' + i + ' should be accepted');
  }
  const blocked = await emitAck(visitor.socket, 'chat:message', { text: 'Message 26' });
  assert.deepEqual(blocked, { ok: false, error: 'slow-down' });

  const session = await ChatSession.findOne({ visitorId: visitor.visitorId });
  assert.equal(session.messages.length, 25);
  assert.equal(session.messages[24].text, 'Message 24');

  // Another visitor has an independent allowance.
  const other = await connectVisitor();
  assert.equal((await emitAck(other.socket, 'chat:start', { name: 'Second Visitor' })).ok, true);
  assert.deepEqual(await emitAck(other.socket, 'chat:message', { text: 'Hello from the second visitor' }), { ok: true });
});

// ---------------------------------------------------------------------------
// Admin REST API for chats
// ---------------------------------------------------------------------------

test('chat administration requires auth and supports read state, listing, search, archiving, reopening and delete', async () => {
  const anon = await request(app).get('/api/chats');
  assert.equal(anon.status, 401);

  const admin = await connectAdmin();
  const visitor = await connectVisitor();
  await emitAck(visitor.socket, 'chat:start', { name: 'Ada Visitor' });
  await emitAck(visitor.socket, 'chat:message', { text: 'Question about APIs' });
  const session = await ChatSession.findOne({ visitorId: visitor.visitorId });

  const { session: loginSession } = admin;
  const auth = (req) => loginSession.auth(req, { csrf: false });

  const unreadCount = await auth(request(app).get('/api/chats/unread-count'));
  assert.equal(unreadCount.status, 200);
  assert.deepEqual(unreadCount.body, { unread: 1 });

  const list = await auth(request(app).get('/api/chats'));
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.unread, 1);
  assert.equal(list.body.pages, 1);
  assert.equal(list.body.items[0].id, session.id);
  assert.equal(list.body.items[0].unreadByAdmin, true);

  assert.equal((await auth(request(app).get('/api/chats?q=APIS'))).body.total, 1);
  assert.equal((await auth(request(app).get('/api/chats?q=unrelated'))).body.total, 0);
  assert.equal((await auth(request(app).get('/api/chats?status=closed'))).body.total, 0);
  assert.equal((await auth(request(app).get('/api/chats?status=all'))).body.total, 1);

  const single = await auth(request(app).get('/api/chats/' + session.id));
  assert.equal(single.status, 200);
  assert.equal(single.body.messages.length, 1);
  assert.equal((await auth(request(app).get('/api/chats/nope'))).status, 400);
  assert.equal((await auth(request(app).get('/api/chats/64b7f0c2a1b2c3d4e5f60718'))).status, 404);

  // Mark read via the convenience endpoint and via PATCH.
  const markedRead = await loginSession.auth(request(app).post('/api/chats/' + session.id + '/read')).send({});
  assert.equal(markedRead.status, 200);
  assert.equal(markedRead.body.unreadByAdmin, false);
  assert.deepEqual((await auth(request(app).get('/api/chats/unread-count'))).body, { unread: 0 });
  assert.equal((await loginSession.auth(request(app).post('/api/chats/nope/read')).send({})).status, 400);
  assert.equal(
    (await loginSession.auth(request(app).post('/api/chats/64b7f0c2a1b2c3d4e5f60718/read')).send({})).status,
    404
  );

  // PATCH requires CSRF and a valid body.
  const noCsrf = await loginSession.auth(request(app).patch('/api/chats/' + session.id), { csrf: false }).send({ unreadByAdmin: true });
  assert.equal(noCsrf.status, 403);
  const emptyPatch = await loginSession.auth(request(app).patch('/api/chats/' + session.id)).send({});
  assert.equal(emptyPatch.status, 400);
  assert.match(emptyPatch.body.error, /Nothing to update/i);
  const badPatch = await loginSession.auth(request(app).patch('/api/chats/' + session.id)).send({ status: 'archived' });
  assert.equal(badPatch.status, 400);
  const invalidId = await loginSession.auth(request(app).patch('/api/chats/nope')).send({ unreadByAdmin: true });
  assert.equal(invalidId.status, 400);
  const missing = await loginSession.auth(request(app).patch('/api/chats/64b7f0c2a1b2c3d4e5f60718')).send({ unreadByAdmin: true });
  assert.equal(missing.status, 404);

  // Archive (status: closed): emits chat:update to admins and chat:closed to the visitor.
  const adminUpdate = nextEvent(admin.socket, 'chat:update');
  const visitorClosed = nextEvent(visitor.socket, 'chat:closed');
  const archived = await loginSession.auth(request(app).patch('/api/chats/' + session.id)).send({ status: 'closed' });
  assert.equal(archived.status, 200);
  assert.equal(archived.body.status, 'closed');
  assert.ok(archived.body.closedAt);
  assert.ok(archived.body.archivedAt);
  assert.equal(archived.body.unreadByAdmin, false);

  const updatedEvent = await adminUpdate;
  assert.equal(updatedEvent.id, session.id);
  assert.equal(updatedEvent.status, 'closed');
  assert.deepEqual(await visitorClosed, { reason: 'This conversation was archived.' });

  // A closed conversation cannot accept visitor messages and is hidden from the default list.
  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', { text: 'Are you still there?' }), {
    ok: false,
    error: 'closed',
  });
  assert.equal((await auth(request(app).get('/api/chats'))).body.total, 0);
  assert.equal((await auth(request(app).get('/api/chats?status=closed'))).body.total, 1);
  assert.equal((await auth(request(app).get('/api/chats?status=all'))).body.total, 1);

  // Resuming a closed conversation returns its history with closed: true.
  const resumeClosed = await emitAck(visitor.socket, 'chat:start', {});
  assert.equal(resumeClosed.ok, true);
  assert.equal(resumeClosed.closed, true);
  assert.equal(resumeClosed.status, 'closed');
  assert.equal(resumeClosed.messages.length, 1);

  // Reopen: timestamps clear and the visitor can write again.
  const reopened = await loginSession.auth(request(app).patch('/api/chats/' + session.id)).send({ status: 'open' });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.status, 'open');
  assert.equal(reopened.body.closedAt, null);
  assert.equal(reopened.body.archivedAt, null);
  assert.deepEqual(await emitAck(visitor.socket, 'chat:message', { text: 'Thanks for reopening' }), { ok: true });
  assert.equal((await auth(request(app).get('/api/chats'))).body.total, 1);

  // Admin reply on a closed conversation is refused with 'closed'.
  const secondVisitor = await connectVisitor();
  await emitAck(secondVisitor.socket, 'chat:start', { name: 'Closed Thread' });
  const secondSession = await ChatSession.findOne({ visitorId: secondVisitor.visitorId });
  await loginSession.auth(request(app).patch('/api/chats/' + secondSession.id)).send({ status: 'closed' });
  assert.deepEqual(await emitAck(admin.socket, 'chat:reply', { sessionId: secondSession.id, text: 'Too late' }), {
    ok: false,
    error: 'closed',
  });

  // Delete emits chat:removed to admins and chat:closed to the visitor and removes the record.
  const removedEvent = nextEvent(admin.socket, 'chat:removed');
  const removedClosed = nextEvent(visitor.socket, 'chat:closed', {
    filter: (payload) => /removed/i.test(payload.reason),
  });
  const noCsrfDelete = await loginSession.auth(request(app).delete('/api/chats/' + session.id), { csrf: false });
  assert.equal(noCsrfDelete.status, 403);
  const deleted = await loginSession.auth(request(app).delete('/api/chats/' + session.id));
  assert.equal(deleted.status, 200);
  assert.deepEqual(deleted.body, { ok: true });
  assert.deepEqual(await removedEvent, { id: session.id });
  assert.deepEqual(await removedClosed, { reason: 'This conversation was removed.' });
  assert.equal(await ChatSession.findById(session.id), null);
  assert.equal((await loginSession.auth(request(app).delete('/api/chats/' + session.id))).status, 404);
  assert.equal((await loginSession.auth(request(app).delete('/api/chats/nope'))).status, 400);
  assert.equal(
    (await loginSession.auth(request(app).delete('/api/chats/64b7f0c2a1b2c3d4e5f60718'))).status,
    404
  );
});

test('chat listing paginates and filters open conversations, newest activity first', async () => {
  const { session } = await adminAuth();
  const base = Date.now() - 60000;
  await ChatSession.create([
    { visitorId: 'v1', name: 'Alpha', lastMessageAt: new Date(base + 1000), messages: [{ from: 'visitor', text: 'alpha text' }] },
    { visitorId: 'v2', name: 'Beta', lastMessageAt: new Date(base + 2000), messages: [{ from: 'visitor', text: 'beta text' }] },
    { visitorId: 'v3', name: 'Gamma', lastMessageAt: new Date(base + 3000), status: 'closed' },
    { visitorId: 'v4', name: 'Delta', lastMessageAt: new Date(base + 4000), messages: [{ from: 'visitor', text: 'delta text' }] },
  ]);

  const auth = (req) => session.auth(req, { csrf: false });
  const all = await auth(request(app).get('/api/chats?status=all'));
  assert.equal(all.body.total, 4);
  assert.deepEqual(all.body.items.map((item) => item.name), ['Delta', 'Gamma', 'Beta', 'Alpha']);

  const page = await auth(request(app).get('/api/chats?limit=2&page=1'));
  assert.equal(page.body.total, 3);
  assert.equal(page.body.pages, 2);
  assert.deepEqual(page.body.items.map((item) => item.name), ['Delta', 'Beta']);
  const page2 = await auth(request(app).get('/api/chats?limit=2&page=2'));
  assert.deepEqual(page2.body.items.map((item) => item.name), ['Alpha']);

  const search = await auth(request(app).get('/api/chats?q=alpha'));
  assert.equal(search.body.total, 1);
  assert.equal(search.body.items[0].name, 'Alpha');

  // Regex characters in the search box are treated literally, not as a pattern.
  assert.equal((await auth(request(app).get('/api/chats?q=.*'))).body.total, 0);
});

// ---------------------------------------------------------------------------
// Admin socket session invalidation
// ---------------------------------------------------------------------------

test('changing the admin password disconnects older admin sockets and invalidates their socket tokens', async () => {
  const older = await connectAdmin();
  const second = await adminAuth();
  const newPassword = 'BrandNewPassword789!';

  const disconnected = new Promise((resolve) => older.socket.once('disconnect', (reason) => resolve(reason)));
  const changed = await second.session
    .auth(request(app).post('/api/auth/change-password'))
    .send({ currentPassword: DEFAULT_PASSWORD, newPassword });
  assert.equal(changed.status, 200);

  const reason = await disconnected;
  assert.equal(reason, 'io server disconnect');

  // The old token is still cryptographically valid for its 120s window, but tokenVersion moved on.
  await assert.rejects(connectSocket(older.token), /Session was invalidated/);

  // The refreshed session cookie issued by change-password works for a fresh socket token.
  const rotatedCookie = changed.headers['set-cookie'].map((cookie) => cookie.split(';')[0]).join('; ');
  const freshTokenRes = await request(app).get('/api/auth/socket-token').set('Cookie', rotatedCookie);
  assert.equal(freshTokenRes.status, 200);
  const freshToken = freshTokenRes.body.token;
  const freshSocket = await connectSocket(freshToken);
  assert.equal(freshSocket.connected, true);

  // Visitor sockets are not affected by an admin password change.
  const visitor = await connectVisitor();
  const stillConnected = visitor.socket.connected;
  assert.equal(stillConnected, true);
});

test('admin logout disconnects dashboard sockets and revokes the old session and socket token', async () => {
  const admin = await connectAdmin();
  const disconnected = new Promise((resolve) => admin.socket.once('disconnect', (reason) => resolve(reason)));

  const out = await admin.session.auth(request(app).post('/api/auth/logout'));
  assert.equal(out.status, 200);
  assert.equal(await disconnected, 'io server disconnect');

  const staleMe = await admin.session.auth(request(app).get('/api/auth/me'), { csrf: false });
  assert.equal(staleMe.status, 401);

  await assert.rejects(connectSocket(admin.token), /Session was invalidated/);

  const fresh = await adminAuth();
  assert.equal(fresh.session.csrfToken.length, 64);
});

test('visitor sockets are capped per visitor and a closed tab frees a slot', async () => {
  const auth = await visitorAuth();
  const sockets = [];
  for (let i = 0; i < 8; i += 1) sockets.push(await connectSocket(auth.token));

  await assert.rejects(connectSocket(auth.token), /Too many connections/);

  // Closing one tab frees a slot; retry briefly because the server processes the disconnect asynchronously.
  sockets[0].disconnect();
  await waitFor(async function () {
    try {
      const replacement = await connectSocket(auth.token);
      sockets.push(replacement);
      return replacement.connected;
    } catch (err) {
      return false;
    }
  }, { timeout: 3000, interval: 100 });
  assert.equal(sockets.filter((socket) => socket.connected).length, 8);
});
