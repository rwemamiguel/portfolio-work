// Shared setup for the backend integration tests.
// Every test file runs in its own process (node --test) with its own in-memory MongoDB.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-0123456789abcdef0123456789abcdef';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.ANALYTICS_TIMEZONE = 'UTC';
process.env.ANALYTICS_RETENTION_DAYS = '180';

import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';

export const DEFAULT_PASSWORD = 'AdminPassword123!';

let mongo = null;
let adminPasswordHash = '';

export async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  // Make sure unique / TTL indexes exist before tests depend on them.
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  adminPasswordHash = await bcrypt.hash(DEFAULT_PASSWORD, 4);
  return mongo;
}

export async function stopDb() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  mongo = null;
}

// Empties every collection and (by default) recreates the single admin account.
export async function resetDb({ admin = true } = {}) {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.keys(collections).map((name) => collections[name].deleteMany({})));
  if (admin) {
    const { default: Admin } = await import('../src/models/Admin.js');
    await Admin.create({ passwordHash: adminPasswordHash, tokenVersion: 0 });
  }
}

let ipCounter = 0;

// A fresh client IP per call keeps per-IP rate limits isolated between tests.
export function nextIp() {
  ipCounter += 1;
  return '10.' + ((ipCounter >> 16) & 255) + '.' + ((ipCounter >> 8) & 255) + '.' + (ipCounter & 255);
}

// Makes a supertest request with a unique client IP.
export function fresh(req) {
  return req.set('X-Forwarded-For', nextIp());
}

export async function login(app, password = DEFAULT_PASSWORD) {
  const res = await request(app)
    .post('/api/auth/login')
    .set('X-Forwarded-For', nextIp())
    .send({ password });
  if (res.status !== 200) {
    throw new Error('Test login failed: ' + res.status + ' ' + JSON.stringify(res.body));
  }
  const setCookies = res.headers['set-cookie'] || [];
  const cookieHeader = setCookies.map((cookie) => cookie.split(';')[0]).join('; ');
  const csrfToken = res.body.csrfToken;
  return {
    setCookies,
    cookieHeader,
    csrfToken,
    // Attaches the admin session cookie and, by default, the CSRF header.
    auth(req, { csrf = true } = {}) {
      req = req.set('Cookie', cookieHeader);
      if (csrf) req = req.set('X-CSRF-Token', csrfToken);
      return req;
    },
  };
}

// Removes optional integration credentials so tests control them explicitly.
export function clearIntegrationEnv() {
  [
    'RESEND_API_KEY',
    'EMAIL_PROVIDER',
    'EMAIL_FROM',
    'ADMIN_NOTIFICATION_EMAIL',
    'EMAIL_REPLY_TO',
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_SECURE',
    'SMTP_REQUIRE_TLS',
    'SMTP_USER',
    'SMTP_PASS',
    'TURNSTILE_SECRET_KEY',
    'CAL_WEBHOOK_SECRET',
    'RESEND_WEBHOOK_SECRET',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
    'GITHUB_TOKEN',
  ].forEach((key) => {
    delete process.env[key];
  });
}

export function setEmailEnv() {
  process.env.RESEND_API_KEY = 're_test_key_123456';
  process.env.EMAIL_FROM = 'Portfolio <hello@example.test>';
  process.env.ADMIN_NOTIFICATION_EMAIL = 'owner@example.test';
  process.env.EMAIL_REPLY_TO = 'reply@example.test';
}

// Replaces global fetch with a controllable stub that records every call.
export function mockFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async function (url, options = {}) {
    const entry = { url: String(url), options: options || {}, body: options && options.body };
    calls.push(entry);
    return handler(entry, calls.length);
  };
  return {
    calls,
    restore() {
      globalThis.fetch = original;
    },
  };
}

export function jsonResponse(data, { status = 200, ok = status < 400, statusText = 'OK' } = {}) {
  return {
    ok,
    status,
    statusText,
    headers: new Headers(),
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

export function resendSuccess(id = 're_test_email_1') {
  return async function () {
    return jsonResponse({ id }, { status: 200, statusText: 'OK' });
  };
}

export function resendFailure(message = 'Provider is down', status = 500) {
  return async function () {
    return jsonResponse({ message, name: 'application_error', statusCode: status }, {
      status,
      ok: false,
      statusText: 'Server Error',
    });
  };
}

export function parseEmailBody(call) {
  return typeof call.body === 'string' ? JSON.parse(call.body) : call.body;
}
