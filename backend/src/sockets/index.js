import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import ChatSession from '../models/ChatSession.js';
import Admin from '../models/Admin.js';
import VisitorSession from '../models/VisitorSession.js';
import { verifyVisitorSocketToken } from '../middleware/visitor.js';
import { createMemoryLimiter } from '../middleware/security.js';
import { setIo, setLiveSnapshot, setChatOnline } from '../lib/realtime.js';
import { createNotification } from '../lib/notifications.js';
import logger from '../lib/logger.js';

const MAX_MESSAGE_LENGTH = 1000;
const MAX_MESSAGES_PER_CHAT = 500;

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

// Restrict live presence to real public routes so a client cannot inject arbitrary keys
// into the admin live snapshot (only the homepage, blog index and blog posts exist).
function cleanPath(value) {
  if (typeof value !== 'string') return '/';
  const path = value.split('?')[0].split('#')[0].trim();
  if (path === '/' || path === '') return '/';
  if (/^\/[a-z0-9-]+\/?$/i.test(path) && path.replace(/\/$/, '').toLowerCase() === '/blog') return '/blog';
  if (/^\/blog\/[a-z0-9._-]+$/i.test(path)) return path.slice(0, 160);
  return '/';
}

function summary(session) {
  const last = session.messages[session.messages.length - 1];
  return {
    id: session.id,
    visitorId: session.visitorId,
    name: session.name,
    unreadByAdmin: session.unreadByAdmin,
    unreadByVisitor: session.unreadByVisitor,
    status: session.status,
    lastMessageAt: session.lastMessageAt,
    preview: last ? last.text.slice(0, 100) : '',
  };
}

function plain(message) {
  return { from: message.from, text: message.text, at: message.at };
}

export function initSockets(httpServer, app, origins) {
  const io = new Server(httpServer, {
    cors: { origin: origins, credentials: true },
    maxHttpBufferSize: 1e5, // 100 kB is plenty for chat messages
    pingTimeout: 30000,
  });
  setIo(io);
  app.set('io', io);

  const visitors = new Map(); // socket.id -> { visitorId, path }
  const acceptingAdmins = new Set();
  const replyLimiter = createMemoryLimiter({ limit: 30, windowMs: 10000 });
  const visitorChatLimiter = createMemoryLimiter({ limit: 25, windowMs: 60000 });
  const presenceLimiter = createMemoryLimiter({ limit: 60, windowMs: 10000 });
  const MAX_VISITOR_SOCKETS = 8;

  function chatOpen() {
    const open = acceptingAdmins.size > 0;
    setChatOnline(open);
    return open;
  }

  function broadcastPresence() {
    const payload = { online: chatOpen() };
    io.emit('admin:presence', payload);
    io.to('admins').emit('chat:state', payload);
  }

  function snapshot() {
    const people = new Set();
    const pages = {};
    visitors.forEach(function (visitor) {
      people.add(visitor.visitorId);
      pages[visitor.path] = (pages[visitor.path] || 0) + 1;
    });
    const result = { online: people.size, pages: pages };
    setLiveSnapshot(result);
    return result;
  }

  // Many visitors arriving at once would cause a burst of updates; send at most one every 400 ms.
  let snapshotTimer = null;
  function scheduleSnapshot() {
    if (snapshotTimer) return;
    snapshotTimer = setTimeout(function () {
      snapshotTimer = null;
      const live = snapshot();
      io.to('admins').emit('analytics:live', { online: live.online, pages: live.pages });
    }, 400);
  }

  // ---- handshake authentication ----
  io.use(async function (socket, next) {
    try {
      const origin = socket.handshake.headers && socket.handshake.headers.origin;
      if (origin && !origins.includes(String(origin).replace(/\/$/, ''))) {
        return next(new Error('Origin not allowed'));
      }
      const auth = socket.handshake.auth || {};
      if (auth.token) {
        // Try an admin dashboard token first (short-lived, purpose 'socket').
        let payload = null;
        try {
          payload = jwt.verify(auth.token, process.env.JWT_SECRET);
        } catch (err) {
          payload = null;
        }
        if (payload && payload.purpose === 'socket') {
          if (payload.role !== 'admin' || !payload.sub || !payload.sid || !mongoose.isValidObjectId(payload.sub)) {
            return next(new Error('Invalid admin token'));
          }
          const admin = await Admin.findById(payload.sub).select('tokenVersion');
          if (!admin || (admin.tokenVersion || 0) !== (payload.tv || 0)) {
            return next(new Error('Session was invalidated'));
          }
          socket.data.isAdmin = true;
          socket.data.adminId = payload.sub;
          socket.data.sid = payload.sid;
          return next();
        }

        // Otherwise it must be a server-issued visitor socket token.
        const visitor = verifyVisitorSocketToken(auth.token);
        if (!visitor) return next(new Error('Invalid visitor token'));
        const exists = await VisitorSession.exists({ visitorId: visitor.visitorId });
        if (!exists) return next(new Error('Unknown visitor'));
        let tabs = 0;
        for (const entry of visitors.values()) {
          if (entry.visitorId === visitor.visitorId) tabs += 1;
        }
        if (tabs >= MAX_VISITOR_SOCKETS) return next(new Error('Too many connections'));
        socket.data.isAdmin = false;
        socket.data.visitorId = visitor.visitorId;
        socket.data.sessionId = visitor.sessionId;
        return next();
      }
      return next(new Error('Authentication required'));
    } catch (err) {
      return next(new Error('Authentication failed'));
    }
  });

  // ---- admin (dashboard) connections ----
  async function handleReply(socket, data, ack) {
    const done = typeof ack === 'function' ? ack : function () {};
    try {
      const text = cleanText(data && data.text, MAX_MESSAGE_LENGTH);
      if (!text) return done({ ok: false, error: 'empty' });
      if (!replyLimiter.allow(String(socket.id))) return done({ ok: false, error: 'slow-down' });
      const sessionId = data && data.sessionId;
      if (!sessionId || !mongoose.isValidObjectId(sessionId)) return done({ ok: false, error: 'no-session' });
      const session = await ChatSession.findById(sessionId);
      if (!session) return done({ ok: false, error: 'no-session' });
      if (session.status !== 'open') return done({ ok: false, error: 'closed' });
      if (session.messages.length >= MAX_MESSAGES_PER_CHAT) return done({ ok: false, error: 'limit' });

      const message = { from: 'admin', text: text, at: new Date() };
      session.messages.push(message);
      session.unreadByAdmin = false;
      session.unreadByVisitor = true;
      session.lastMessageAt = message.at;
      await session.save();

      io.to('chat:' + session.visitorId).emit('chat:message', { message: plain(message), sessionId: session.id });
      io.to('admins').emit('chat:message', { session: summary(session), message: plain(message) });
      done({ ok: true });
    } catch (err) {
      logger.error('Socket chat reply failed', { error: err.message });
      done({ ok: false, error: 'server' });
    }
  }

  function setupAdmin(socket) {
    socket.join('admins');
    acceptingAdmins.add(socket.id);
    broadcastPresence();
    socket.emit('analytics:live', snapshot());
    socket.emit('chat:state', { online: chatOpen() });

    socket.on('chat:accepting', function (value) {
      if (value) acceptingAdmins.add(socket.id);
      else acceptingAdmins.delete(socket.id);
      broadcastPresence();
    });
    socket.on('chat:reply', function (data, ack) {
      handleReply(socket, data, ack);
    });
    socket.on('disconnect', function () {
      acceptingAdmins.delete(socket.id);
      broadcastPresence();
    });
  }

  // ---- visitor connections ----
  function setupVisitor(socket) {
    const visitorId = socket.data.visitorId;
    visitors.set(socket.id, { visitorId: visitorId, path: '/' });
    scheduleSnapshot();
    socket.emit('admin:presence', { online: chatOpen() });

    // Presence-only path update; historical page views are ingested over HTTP so the server
    // can attach the signed visitor cookie and unique index.
    function updatePresence(data) {
      if (!presenceLimiter.allow(String(socket.id))) return;
      const visitor = visitors.get(socket.id);
      if (!visitor) return;
      const next = cleanPath(data && data.path);
      if (next === visitor.path) return;
      visitor.path = next;
      scheduleSnapshot();
    }
    socket.on('page:view', updatePresence);
    socket.on('presence:page', updatePresence);

    // Start (or resume) this visitor's conversation. The visitor id comes from the token.
    socket.on('chat:start', async function (data, ack) {
      const done = typeof ack === 'function' ? ack : function () {};
      try {
        let existing = await ChatSession.findOne({ visitorId: visitorId });
        if (existing) {
          socket.join('chat:' + visitorId);
          return done({
            ok: true,
            name: existing.name,
            messages: existing.messages.map(plain),
            status: existing.status,
            closed: existing.status !== 'open',
          });
        }
        if (!chatOpen()) return done({ ok: false, error: 'offline' });
        if (!visitorChatLimiter.allow('start:' + visitorId)) return done({ ok: false, error: 'slow-down' });
        const name = cleanText(data && data.name, 40) || 'Visitor';
        try {
          existing = await ChatSession.create({ visitorId: visitorId, name: name, messages: [] });
        } catch (err) {
          if (err && err.code === 11000) existing = await ChatSession.findOne({ visitorId: visitorId });
          else throw err;
        }
        socket.join('chat:' + visitorId);
        done({ ok: true, name: existing.name, messages: existing.messages.map(plain), status: existing.status });
      } catch (err) {
        logger.error('Socket chat start failed', { error: err.message });
        done({ ok: false, error: 'server' });
      }
    });

    socket.on('chat:message', async function (data, ack) {
      const done = typeof ack === 'function' ? ack : function () {};
      try {
        const text = cleanText(data && data.text, MAX_MESSAGE_LENGTH);
        if (!text) return done({ ok: false, error: 'empty' });
        if (!visitorChatLimiter.allow('msg:' + visitorId)) return done({ ok: false, error: 'slow-down' });
        if (!chatOpen()) return done({ ok: false, error: 'offline' });

        const session = await ChatSession.findOne({ visitorId: visitorId });
        if (!session) return done({ ok: false, error: 'no-session' });
        if (session.status !== 'open') return done({ ok: false, error: 'closed' });
        if (session.messages.length >= MAX_MESSAGES_PER_CHAT) return done({ ok: false, error: 'limit' });

        const wasUnread = session.unreadByAdmin;
        const message = { from: 'visitor', text: text, at: new Date() };
        session.messages.push(message);
        session.unreadByAdmin = true;
        session.unreadByVisitor = false;
        session.lastMessageAt = message.at;
        await session.save();

        // The visitor's own tabs and every open dashboard get the message at the same moment.
        io.to('chat:' + visitorId).emit('chat:message', { message: plain(message), sessionId: session.id });
        io.to('admins').emit('chat:message', { session: summary(session), message: plain(message) });

        if (!wasUnread) {
          // Await so the dashboard notification is durable before the sender's ack.
          await createNotification({
            type: 'chat_message',
            title: 'New chat message from ' + session.name,
            body: text.slice(0, 160),
            section: 'chat',
            data: { sessionId: session.id },
            dedupeKey: 'chat:' + session.id + ':' + message.at.getTime(),
          }).catch(function () {});
        }
        done({ ok: true });
      } catch (err) {
        logger.error('Socket chat message failed', { error: err.message });
        done({ ok: false, error: 'server' });
      }
    });

    socket.on('disconnect', function () {
      visitors.delete(socket.id);
      scheduleSnapshot();
    });
  }

  io.on('connection', function (socket) {
    if (socket.data.isAdmin) setupAdmin(socket);
    else setupVisitor(socket);
  });

  // Set the initial live snapshot so summaries never show stale values.
  setLiveSnapshot({ online: 0, pages: {} });

  return io;
}
