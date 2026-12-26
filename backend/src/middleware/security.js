import crypto from 'crypto';
import logger from '../lib/logger.js';
import { isAllowedOrigin } from '../lib/origins.js';

// Assigns a request correlation id and writes one structured access log line per request.
export function requestContext(req, res, next) {
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  const started = Date.now();
  res.on('finish', function () {
    if (req.path === '/api/health') return;
    logger.info('request', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Date.now() - started,
    });
  });
  next();
}

// Rejects object keys that look like MongoDB operators or dotted paths anywhere in
// req.body / req.query / req.params. Legitimate payloads only use plain field names.
const MAX_PAYLOAD_DEPTH = 8;

function findDangerousKey(value, depth = 0) {
  if (value === null || typeof value !== 'object') return false;
  // Reject payloads nested deeper than any legitimate request instead of skipping them.
  if (depth > MAX_PAYLOAD_DEPTH) return true;
  const entries = Array.isArray(value) ? value.map(function (v) { return ['', v]; }) : Object.entries(value);
  for (const [key, child] of entries) {
    if (typeof key === 'string' && key !== '' && (key.charAt(0) === '$' || key.indexOf('.') !== -1 || key === '__proto__' || key === 'constructor' || key === 'prototype')) {
      return true;
    }
    if (findDangerousKey(child, depth + 1)) return true;
  }
  return false;
}

export function sanitizeRequestKeys(req, res, next) {
  const body = req.body;
  if (body && !Buffer.isBuffer(body) && findDangerousKey(body)) {
    return res.status(400).json({ error: 'Invalid request fields.' });
  }
  if (findDangerousKey(req.query)) {
    return res.status(400).json({ error: 'Invalid query parameters.' });
  }
  if (findDangerousKey(req.params)) {
    return res.status(400).json({ error: 'Invalid route parameters.' });
  }
  next();
}

// Defence-in-depth against cross-site requests. Browsers always send Origin (or Referer)
// on cross-origin state-changing requests. Requests without either header are non-browser
// clients and are still subject to authentication, CSRF tokens and rate limits.
export function requireTrustedOrigin(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();

  const origin = req.get('origin');
  const referer = req.get('referer');
  let source = null;

  if (origin) {
    source = origin;
  } else if (referer) {
    try {
      source = new URL(referer).origin;
    } catch (err) {
      source = null;
    }
  }

  if (!source) return next();
  if (isAllowedOrigin(source)) return next();

  const host = req.get('host');
  if (host && (source === 'https://' + host || source === 'http://' + host)) return next();

  return res.status(403).json({ error: 'Request origin is not allowed.' });
}

// Lightweight in-memory fixed-window limiter for actions that are not per-IP HTTP routes
// (socket events, per-visitor message caps). Not shared across processes, which is fine for a
// single-instance deployment; the HTTP rate limiters remain the outer guard.
export function createMemoryLimiter({ limit, windowMs }) {
  const hits = new Map();

  function prune(now) {
    if (hits.size < 5000) return;
    for (const [key, times] of hits) {
      const fresh = times.filter((t) => now - t < windowMs);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }

  return {
    allow(key) {
      const now = Date.now();
      prune(now);
      const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
    reset(key) {
      hits.delete(key);
    },
  };
}
