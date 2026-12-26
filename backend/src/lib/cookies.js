import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { cookieSameSite, isProduction } from '../config/env.js';

export const ADMIN_COOKIE = 'token';
export const CSRF_COOKIE = 'csrf_token';
export const VISITOR_COOKIE = 'visitor_token';
export const ADMIN_SESSION_HOURS = 8;

const secureCookies = () => isProduction();

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: cookieSameSite(),
    maxAge: ADMIN_SESSION_HOURS * 60 * 60 * 1000,
    path: '/',
  };
}

export function csrfCookieOptions() {
  return {
    httpOnly: false, // the double-submit value must be readable by the SPA
    secure: secureCookies(),
    sameSite: cookieSameSite(),
    maxAge: ADMIN_SESSION_HOURS * 60 * 60 * 1000,
    path: '/',
  };
}

export function visitorCookieOptions() {
  return {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function clearCookieOptions() {
  return {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: cookieSameSite(),
    path: '/',
  };
}

// ---- CSRF token bound to the admin session id (sid claim in the JWT) ----

export function csrfTokenForSession(sid) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET || '').update('csrf:' + sid).digest('hex');
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  if (left.length === 0 || left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function setAdminSession(res, admin, sid) {
  const token = jwt.sign(
    { sub: admin.id, role: 'admin', sid, tv: admin.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: ADMIN_SESSION_HOURS + 'h' }
  );
  res.cookie(ADMIN_COOKIE, token, adminCookieOptions());
  res.cookie(CSRF_COOKIE, csrfTokenForSession(sid), csrfCookieOptions());
  return csrfTokenForSession(sid);
}

export function clearAdminSession(res) {
  res.clearCookie(ADMIN_COOKIE, clearCookieOptions());
  // clearCookie expires immediately; passing maxAge is deprecated in Express 5.
  const csrfOptions = csrfCookieOptions();
  delete csrfOptions.maxAge;
  res.clearCookie(CSRF_COOKIE, csrfOptions);
}

// ---- visitor / session identity (server-issued, HMAC-signed) ----

function visitorSignature(visitorId, sessionId, issuedAt) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET || '')
    .update('visitor:' + visitorId + ':' + sessionId + ':' + issuedAt)
    .digest('hex');
}

export function issueVisitorCookieValue(visitorId, sessionId, issuedAt = Date.now()) {
  const sig = visitorSignature(visitorId, sessionId, issuedAt);
  return visitorId + '.' + sessionId + '.' + issuedAt + '.' + sig;
}

export function verifyVisitorCookieValue(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const parts = raw.split('.');
  if (parts.length !== 4) return null;
  const [visitorId, sessionId, issuedRaw, sig] = parts;
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(visitorId) || !/^[a-zA-Z0-9_-]{8,64}$/.test(sessionId)) return null;
  const issuedAt = Number(issuedRaw);
  if (!Number.isFinite(issuedAt)) return null;
  if (!safeEqual(sig, visitorSignature(visitorId, sessionId, issuedAt))) return null;
  return { visitorId, sessionId, issuedAt };
}

export const VISITOR_SESSION_TTL_MS = 30 * 60 * 1000;

export function parseVisitorFromCookieHeader(cookieHeader) {
  if (!cookieHeader) return null;
  const match = String(cookieHeader)
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(VISITOR_COOKIE + '='));
  if (!match) return null;
  return verifyVisitorCookieValue(decodeURIComponent(match.slice(VISITOR_COOKIE.length + 1)));
}
