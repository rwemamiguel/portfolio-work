import { io } from 'socket.io-client';
import { api } from '../api/client.js';
import { getVisitorSession } from './visitor.js';

// Empty = same address as the page (development: Vite forwards /socket.io to the backend).
// Production: set VITE_SOCKET_URL to your backend address. Vercel and Netlify cannot proxy
// WebSockets, so the live connection goes straight to the backend while /api still proxies.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

let visitorSocket = null;

/**
 * One shared visitor connection for everything on the public site (live presence, chat,
 * settings updates). Authentication uses the short-lived server-issued visitor token;
 * the browser never supplies its own visitor id. On every reconnect the auth callback
 * asks the server for a fresh token (the previous one may have expired after 15 minutes).
 */
export function getVisitorSocket() {
  if (!visitorSocket) {
    visitorSocket = io(SOCKET_URL, {
      autoConnect: true,
      auth: function (done) {
        getVisitorSession({ maxAgeMs: 2 * 60 * 1000 })
          .then(function (data) { done({ token: data && data.socketToken ? data.socketToken : '' }); })
          .catch(function () { done({ token: '' }); });
      },
    });
  }
  return visitorSocket;
}

// Close the shared visitor connection (e.g. after navigating into the admin dashboard,
// so an admin tab is never counted as a public visitor).
export function closeVisitorSocket() {
  if (!visitorSocket) return;
  visitorSocket.removeAllListeners();
  visitorSocket.disconnect();
  visitorSocket = null;
}

/**
 * The dashboard connection. A fresh short-lived admin socket token is fetched on every
 * (re)connect attempt, and the server disconnects sockets whose session/password changed.
 */
export function createAdminSocket() {
  return io(SOCKET_URL, {
    autoConnect: true,
    auth: function (done) {
      api
        .socketToken()
        .then(function (token) { done({ token: token }); })
        .catch(function () { done({ token: '' }); });
    },
  });
}
