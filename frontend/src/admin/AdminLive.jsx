import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { createAdminSocket } from '../lib/socket.js';

// Everything "live" in the dashboard comes through here: one Socket.IO connection
// authenticated with a short-lived server token, the realtime visitor counter, the click
// feed, chat conversations, inbox/chat/notification unread counters and the toast stack.
// Any dashboard screen can read this state with useAdminLive().

const AdminLiveContext = createContext(null);

export function useAdminLive() {
  return useContext(AdminLiveContext);
}

function normaliseMessage(message) {
  return message ? { from: message.from, text: message.text, at: message.at } : null;
}

// Merges the plain `summary` broadcast by the server into the conversation we already hold.
function mergeSummary(session, summary, message) {
  const incoming = normaliseMessage(message);
  const messages = (session.messages || []).concat(incoming ? [incoming] : []);
  return {
    ...session,
    ...summary,
    messages,
  };
}

export function AdminLiveProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [chatOnline, setChatOnline] = useState(false);
  const [live, setLive] = useState({ online: 0, pages: {} });
  const [clicks, setClicks] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [accepting, setAcceptingState] = useState(true);

  const [unreadInbox, setUnreadInbox] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const [inboxTick, setInboxTick] = useState(0);
  const [chatTick, setChatTick] = useState(0);
  const [notificationTick, setNotificationTick] = useState(0);
  const [appointmentTick, setAppointmentTick] = useState(0);

  const [toasts, setToasts] = useState([]);
  const [focusSession, setFocusSession] = useState(null);

  const supported = typeof Notification !== 'undefined';
  const [alerts, setAlerts] = useState(supported ? Notification.permission : 'unsupported');

  const socketRef = useRef(null);
  const acceptingRef = useRef(true);
  const viewingRef = useRef('overview'); // which dashboard screen is open (no toast for what you are already looking at)
  const timersRef = useRef({});
  const mountedRef = useRef(true);
  const sessionsRef = useRef([]);

  // Always update the ref and state together so socket handlers can read the latest list
  // synchronously (React state updaters run later, during rendering).
  const updateSessions = useCallback(function (updater) {
    const next = typeof updater === 'function' ? updater(sessionsRef.current) : updater;
    sessionsRef.current = Array.isArray(next) ? next : [];
    setSessions(sessionsRef.current);
    return sessionsRef.current;
  }, []);

  const addToast = useCallback(function (toast) {
    const id = Date.now() + Math.random();
    setToasts(function (previous) { return previous.concat([{ ...toast, id: id }]).slice(-4); });
    window.setTimeout(function () {
      setToasts(function (previous) { return previous.filter(function (t) { return t.id !== id; }); });
    }, 7000);
    // Also a desktop notification when this browser tab is in the background.
    if (supported && Notification.permission === 'granted' && document.hidden) {
      try {
        new Notification(toast.title, { body: toast.text });
      } catch (err) {
        /* some browsers block notifications */
      }
    }
  }, [supported]);

  const timers = timersRef;
  const schedule = useCallback(function (key, fn, delay) {
    if (timers.current[key]) window.clearTimeout(timers.current[key]);
    timers.current[key] = window.setTimeout(function () {
      delete timers.current[key];
      fn();
    }, delay || 200);
  }, []);

  const refreshInboxUnread = useCallback(function () {
    return api.messages.unreadCount()
      .then(function (data) {
        if (mountedRef.current) setUnreadInbox(Number(data && data.unread) || 0);
      })
      .catch(function () {});
  }, []);

  const refreshChatsUnread = useCallback(function () {
    return api.chats.unreadCount()
      .then(function (data) {
        if (mountedRef.current) setUnreadChats(Number(data && data.unread) || 0);
      })
      .catch(function () {});
  }, []);

  const refreshNotificationsUnread = useCallback(function () {
    return api.notifications.unreadCount()
      .then(function (data) {
        if (mountedRef.current) setUnreadNotifications(Number(data && data.unread) || 0);
      })
      .catch(function () {});
  }, []);

  const reloadChats = useCallback(function () {
    // status: 'all' so archived (closed) conversations stay available in the Live Chat panel.
    return api.chats.list({ status: 'all', limit: 100 })
      .then(function (data) {
        if (!mountedRef.current) return;
        updateSessions(Array.isArray(data) ? data : (data && data.items) || []);
        if (data && typeof data.unread === 'number') setUnreadChats(data.unread);
      })
      .catch(function () {})
      .finally(function () {
        if (mountedRef.current) setChatsLoading(false);
      });
  }, [updateSessions]);

  useEffect(function () {
    mountedRef.current = true;
    reloadChats();
    refreshInboxUnread();
    refreshNotificationsUnread();

    const socket = createAdminSocket();
    socketRef.current = socket;

    socket.on('connect', function () {
      setConnected(true);
      socket.emit('chat:accepting', acceptingRef.current);
      // Resync anything missed while disconnected (or while the tab was asleep):
      // chat list, inbox/chat/notification badges.
      reloadChats();
      refreshInboxUnread();
      refreshChatsUnread();
      refreshNotificationsUnread();
    });
    socket.on('disconnect', function () { setConnected(false); });
    socket.on('connect_error', function () { setConnected(false); });

    socket.on('chat:state', function (data) { setChatOnline(Boolean(data && data.online)); });
    socket.on('admin:presence', function (data) { setChatOnline(Boolean(data && data.online)); });
    socket.on('analytics:live', function (data) {
      setLive({ online: Number(data && data.online) || 0, pages: (data && data.pages) || {} });
    });
    socket.on('analytics:click', function (click) {
      if (!click) return;
      setClicks(function (previous) { return [click].concat(previous).slice(0, 15); });
    });

    socket.on('inbox:new', function (message) {
      if (!message) return;
      setInboxTick(function (n) { return n + 1; });
      setUnreadInbox(function (n) { return n + 1; });
      schedule('inboxUnread', refreshInboxUnread, 500);
      if (viewingRef.current !== 'inbox') {
        addToast({
          go: 'inbox',
          title: 'New message from ' + (message.name || 'a visitor'),
          text: String(message.subject || message.message || '').slice(0, 90),
        });
      }
    });
    socket.on('inbox:update', function (patch) {
      if (!patch) return;
      setInboxTick(function (n) { return n + 1; });
      schedule('inboxUnread', refreshInboxUnread, 150);
    });
    socket.on('inbox:removed', function () {
      setInboxTick(function (n) { return n + 1; });
      schedule('inboxUnread', refreshInboxUnread, 150);
    });

    socket.on('chat:message', function (data) {
      if (!data || !data.session || !data.message) return;
      const summary = data.session;
      const message = data.message;
      if (sessionsRef.current.some(function (s) { return s.id === summary.id; })) {
        updateSessions(function (previous) {
          return previous.map(function (s) {
            return s.id === summary.id ? mergeSummary(s, summary, message) : s;
          });
        });
      } else {
        // The summary has no message list, so pull the full list for a brand-new conversation.
        schedule('chats', reloadChats, 100);
      }
      setChatTick(function (n) { return n + 1; });
      schedule('chatsUnread', refreshChatsUnread, 150);

      if (message.from === 'visitor' && viewingRef.current !== 'chat') {
        addToast({
          go: 'chat',
          sessionId: summary.id,
          title: (summary.name || 'A visitor') + ' wrote in live chat',
          text: String(message.text || '').slice(0, 90),
        });
      }
    });
    socket.on('chat:update', function (session) {
      if (!session || !session.id) return;
      if (sessionsRef.current.some(function (s) { return s.id === session.id; })) {
        updateSessions(function (previous) {
          return previous.map(function (s) {
            return s.id === session.id ? { ...s, ...session } : s;
          });
        });
      } else {
        updateSessions(function (previous) { return [session].concat(previous); });
      }
      schedule('chatsUnread', refreshChatsUnread, 150);
    });
    socket.on('chat:removed', function (payload) {
      const id = payload && payload.id;
      if (!id) return;
      updateSessions(function (previous) { return previous.filter(function (s) { return s.id !== id; }); });
      schedule('chatsUnread', refreshChatsUnread, 150);
    });

    socket.on('notification:new', function (notification) {
      if (!notification) return;
      setNotificationTick(function (n) { return n + 1; });
      setUnreadNotifications(function (n) { return n + 1; });
      schedule('notifUnread', refreshNotificationsUnread, 500);
      const quiet = notification.type === 'contact_message' || notification.type === 'chat_message';
      if (!quiet && viewingRef.current !== 'notifications') {
        addToast({ go: 'notifications', title: notification.title, text: String(notification.body || '').slice(0, 90) });
      }
    });
    socket.on('notification:update', function () {
      setNotificationTick(function (n) { return n + 1; });
      schedule('notifUnread', refreshNotificationsUnread, 150);
    });

    socket.on('appointment:update', function () {
      setAppointmentTick(function (n) { return n + 1; });
    });

    return function () {
      mountedRef.current = false;
      Object.keys(timers.current).forEach(function (key) { window.clearTimeout(timers.current[key]); });
      timers.current = {};
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [addToast, refreshChatsUnread, refreshInboxUnread, refreshNotificationsUnread, reloadChats, schedule, updateSessions]);


  function setAccepting(value) {
    acceptingRef.current = value;
    setAcceptingState(value);
    if (socketRef.current) socketRef.current.emit('chat:accepting', value);
  }

  function reply(sessionId, text) {
    return new Promise(function (resolve) {
      if (!socketRef.current || !socketRef.current.connected) {
        return resolve({ ok: false, error: 'offline' });
      }
      let settled = false;
      const timer = window.setTimeout(function () {
        if (settled) return;
        settled = true;
        resolve({ ok: false, error: 'timeout' });
      }, 15000);
      socketRef.current.emit('chat:reply', { sessionId: sessionId, text: text }, function (result) {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(result || { ok: false, error: 'server' });
      });
    });
  }

  async function markChatRead(sessionId) {
    updateSessions(function (previous) {
      return previous.map(function (s) { return s.id === sessionId ? { ...s, unreadByAdmin: false } : s; });
    });
    setUnreadChats(function (n) { return Math.max(0, n - 1); });
    try {
      await api.chats.markRead(sessionId);
    } catch (err) {
      /* the next unread refresh will correct the badge */
    }
    schedule('chatsUnread', refreshChatsUnread, 400);
  }

  async function markChatUnread(sessionId) {
    const updated = await api.chats.update(sessionId, { unreadByAdmin: true });
    if (updated && updated.id) {
      updateSessions(function (previous) {
        return previous.map(function (s) { return s.id === updated.id ? { ...s, ...updated } : s; });
      });
    }
    schedule('chatsUnread', refreshChatsUnread, 150);
    return updated;
  }

  async function setChatStatus(sessionId, status) {
    const updated = await api.chats.update(sessionId, { status: status });
    if (updated && updated.id) {
      updateSessions(function (previous) {
        return previous.map(function (s) { return s.id === sessionId ? { ...s, ...updated } : s; });
      });
    }
    schedule('chatsUnread', refreshChatsUnread, 150);
    return updated;
  }

  async function removeChat(sessionId) {
    await api.chats.remove(sessionId);
    updateSessions(function (previous) { return previous.filter(function (s) { return s.id !== sessionId; }); });
    schedule('chatsUnread', refreshChatsUnread, 150);
  }

  function enableAlerts() {
    if (!supported) return;
    Notification.requestPermission().then(setAlerts).catch(function () {});
  }

  function dismissToast(id) {
    setToasts(function (previous) { return previous.filter(function (t) { return t.id !== id; }); });
  }

  const value = {
    connected,
    chatOnline,
    live,
    clicks,
    sessions,
    chatsLoading,
    accepting,
    setAccepting,
    reply,
    markChatRead,
    markChatUnread,
    setChatStatus,
    removeChat,
    reloadChats,
    unreadChats,
    chatTick,
    unreadInbox,
    inboxTick,
    refreshInboxUnread,
    unreadNotifications,
    notificationTick,
    refreshNotificationsUnread,
    appointmentTick,
    toasts,
    addToast,
    dismissToast,
    alerts,
    enableAlerts,
    focusSession,
    setFocusSession,
    setViewing: function (section) { viewingRef.current = section; },
  };

  return <AdminLiveContext.Provider value={value}>{children}</AdminLiveContext.Provider>;
}
