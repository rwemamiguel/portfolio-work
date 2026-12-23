import { io } from 'socket.io-client';
import { api } from '../api/client.js';
import { getVisitorSession } from './visitor.js';

// Production connects straight to the Render backend because static hosts and Cloudflare
// Pages Functions cannot proxy Socket.IO's WebSockets (while /api still proxies same-origin).
// VITE_SOCKET_URL overrides the default; development leaves it empty so Vite proxies /socket.io.
const DEFAULT_PROD_SOCKET_URL = 'https://portfolio-work-il4a.onrender.com';
const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? DEFAULT_PROD_SOCKET_URL : undefined);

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
