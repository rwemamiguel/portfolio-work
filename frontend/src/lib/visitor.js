import { api } from '../api/client.js';

// The server issues a 15-minute, purpose-scoped Socket.IO token together with a signed
// anonymous visitor cookie. We cache the latest session call so concurrent callers
// (page-view tracking + the socket handshake) do not race to create two visitors.
let cached = null;
let cachedAt = 0;

export function getVisitorSession(options) {
  const maxAgeMs = (options && options.maxAgeMs) || 0;
  const fresh = options && options.fresh === true;
  if (!fresh && cached && Date.now() - cachedAt < maxAgeMs) return cached;
  if (!fresh && cached && Date.now() - cachedAt < 1000) return cached; // a call is already in flight
  const promise = api
    .analyticsSession()
    .then(function (data) {
      if (cached === promise) cachedAt = Date.now();
      return data;
    })
    .catch(function (err) {
      if (cached === promise) {
        cached = null;
        cachedAt = 0;
      }
      throw err;
    });
  cached = promise;
  cachedAt = Date.now();
  return promise;
}

export function resetVisitorSession() {
  cached = null;
  cachedAt = 0;
}
