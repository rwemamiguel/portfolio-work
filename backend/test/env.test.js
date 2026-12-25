import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateEnv,
  integrationStatus,
  cookieSameSite,
  getEnv,
  isProduction,
  isTest,
} from '../src/config/env.js';

const ENV_KEYS = [
  'NODE_ENV',
  'MONGODB_URI',
  'JWT_SECRET',
  'FRONTEND_URL',
  'ANALYTICS_RETENTION_DAYS',
  'ANALYTICS_TIMEZONE',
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
  'COOKIE_SAMESITE',
];

let saved = {};

function clearAll() {
  ENV_KEYS.forEach((key) => delete process.env[key]);
}

function setBase(overrides = {}) {
  clearAll();
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/portfolio-test';
  process.env.JWT_SECRET = 'a'.repeat(32);
  Object.assign(process.env, overrides);
}

function captureLogger() {
  const warnings = [];
  return {
    warnings,
    logger: {
      warn(message) {
        warnings.push(String(message));
      },
    },
  };
}

beforeEach(() => {
  saved = {};
  ENV_KEYS.forEach((key) => {
    saved[key] = process.env[key];
  });
});

afterEach(() => {
  ENV_KEYS.forEach((key) => {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  });
});

test('a valid minimal configuration passes and clearly warns about every unconfigured integration', () => {
  setBase();
  const { warnings, logger } = captureLogger();
  const status = validateEnv({ logger });

  assert.deepEqual(status, {
    email: false,
    turnstile: false,
    calWebhook: false,
    resendWebhook: false,
    cloudinary: false,
    githubToken: false,
  });

  assert.equal(warnings.length, 5);
  assert.ok(warnings.some((line) => /Resend email is not configured/.test(line) && /RESEND_API_KEY, EMAIL_FROM, ADMIN_NOTIFICATION_EMAIL/.test(line)));
  assert.ok(warnings.some((line) => /Cloudflare Turnstile is not configured/.test(line)));
  assert.ok(warnings.some((line) => /Cal\.com webhooks is not configured/.test(line) && /CAL_WEBHOOK_SECRET/.test(line)));
  assert.ok(warnings.some((line) => /Resend webhooks is not configured/.test(line) && /RESEND_WEBHOOK_SECRET/.test(line)));
  assert.ok(warnings.some((line) => /Cloudinary uploads is not configured/.test(line)));

  // Turnstile only warns about blocking contact in production.
  assert.equal(warnings.some((line) => /public contact submissions will be rejected/.test(line)), false);
});

test('MONGODB_URI and JWT_SECRET are required', () => {
  setBase({ MONGODB_URI: '' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /MONGODB_URI is required/);

  setBase({ JWT_SECRET: '' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /JWT_SECRET is required/);

  // Both problems are reported together so the operator fixes them in one pass.
  clearAll();
  assert.throws(
    () => validateEnv({ logger: { warn() {} } }),
    (err) => /MONGODB_URI is required/.test(err.message) && /JWT_SECRET is required/.test(err.message)
  );
});

test('JWT_SECRET must be at least 32 characters long', () => {
  setBase({ JWT_SECRET: 'short-secret' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /JWT_SECRET must be at least 32 characters long/);

  setBase({ JWT_SECRET: 'b'.repeat(31) });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /at least 32 characters/);

  setBase({ JWT_SECRET: 'c'.repeat(32) });
  assert.doesNotThrow(() => validateEnv({ logger: { warn() {} } }));
});

test('FRONTEND_URL is only mandatory in production', () => {
  setBase({ NODE_ENV: 'development' });
  assert.doesNotThrow(() => validateEnv({ logger: { warn() {} } }));

  setBase({ NODE_ENV: 'production' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /FRONTEND_URL is required in production/);

  setBase({ NODE_ENV: 'production', FRONTEND_URL: 'https://portfolio.example' });
  assert.doesNotThrow(() => validateEnv({ logger: { warn() {} } }));
});

test('in production without Turnstile, startup warns that public contact submissions are blocked', () => {
  setBase({ NODE_ENV: 'production', FRONTEND_URL: 'https://portfolio.example' });
  const { warnings, logger } = captureLogger();
  validateEnv({ logger });
  assert.ok(warnings.some((line) => /Turnstile is not configured in production/.test(line)));
  assert.ok(warnings.some((line) => /public contact submissions will be rejected/.test(line)));

  setBase({ NODE_ENV: 'production', FRONTEND_URL: 'https://portfolio.example', TURNSTILE_SECRET_KEY: 'secret' });
  const second = captureLogger();
  validateEnv({ logger: second.logger });
  assert.equal(second.warnings.some((line) => /Turnstile/.test(line)), false);
});

test('ANALYTICS_RETENTION_DAYS must be a whole number between 1 and 3650 when set', () => {
  for (const bad of ['0', '-5', 'abc', '3651', '12.5', 'Infinity']) {
    setBase({ ANALYTICS_RETENTION_DAYS: bad });
    assert.throws(
      () => validateEnv({ logger: { warn() {} } }),
      /ANALYTICS_RETENTION_DAYS must be a whole number between 1 and 3650/,
      'expected rejection for ' + bad
    );
  }
  for (const good of ['1', '180', '3650', ' 90 ', '']) {
    setBase({ ANALYTICS_RETENTION_DAYS: good });
    assert.doesNotThrow(() => validateEnv({ logger: { warn() {} } }), 'expected acceptance for ' + JSON.stringify(good));
  }
});

test('ANALYTICS_TIMEZONE must be a valid IANA timezone when set', () => {
  for (const bad of ['Mars/Olympus', 'Not/AZone', 'UTC+3']) {
    setBase({ ANALYTICS_TIMEZONE: bad });
    assert.throws(
      () => validateEnv({ logger: { warn() {} } }),
      /ANALYTICS_TIMEZONE must be a valid IANA timezone/,
      'expected rejection for ' + bad
    );
  }
  for (const good of ['UTC', 'Africa/Kigali', 'Europe/London', 'America/New_York', '']) {
    setBase({ ANALYTICS_TIMEZONE: good });
    assert.doesNotThrow(() => validateEnv({ logger: { warn() {} } }), 'expected acceptance for ' + JSON.stringify(good));
  }
});

test('integrationStatus reports each integration only when all its required variables are present', () => {
  setBase();
  assert.deepEqual(integrationStatus(), {
    email: false,
    turnstile: false,
    calWebhook: false,
    resendWebhook: false,
    cloudinary: false,
    githubToken: false,
  });

  setBase({ RESEND_API_KEY: 're_123', EMAIL_FROM: 'hello@example.test' });
  assert.equal(integrationStatus().email, false, 'ADMIN_NOTIFICATION_EMAIL is still missing');

  process.env.ADMIN_NOTIFICATION_EMAIL = 'owner@example.test';
  assert.equal(integrationStatus().email, true);

  process.env.TURNSTILE_SECRET_KEY = 'ts';
  process.env.CAL_WEBHOOK_SECRET = 'cal';
  process.env.RESEND_WEBHOOK_SECRET = 'resend';
  process.env.CLOUDINARY_CLOUD_NAME = 'cloud';
  process.env.CLOUDINARY_API_KEY = 'key';
  process.env.GITHUB_TOKEN = 'ghp_x';
  assert.equal(integrationStatus().cloudinary, false, 'secret is still missing');

  process.env.CLOUDINARY_API_SECRET = 'secret';
  const status = integrationStatus();
  assert.equal(status.turnstile, true);
  assert.equal(status.calWebhook, true);
  assert.equal(status.resendWebhook, true);
  assert.equal(status.cloudinary, true);
  assert.equal(status.githubToken, true);
});

test('a fully configured environment produces no warnings and reports all integrations configured', () => {
  setBase({
    RESEND_API_KEY: 're_123',
    EMAIL_FROM: 'hello@example.test',
    ADMIN_NOTIFICATION_EMAIL: 'owner@example.test',
    EMAIL_REPLY_TO: 'reply@example.test',
    TURNSTILE_SECRET_KEY: 'ts',
    CAL_WEBHOOK_SECRET: 'cal',
    RESEND_WEBHOOK_SECRET: 'resend',
    CLOUDINARY_CLOUD_NAME: 'cloud',
    CLOUDINARY_API_KEY: 'key',
    CLOUDINARY_API_SECRET: 'secret',
    GITHUB_TOKEN: 'ghp_x',
  });
  const { warnings, logger } = captureLogger();
  const status = validateEnv({ logger });
  assert.equal(warnings.length, 0);
  assert.ok(Object.values(status).every(Boolean));
});

test('email configured without EMAIL_REPLY_TO logs a fallback warning', () => {
  setBase({
    RESEND_API_KEY: 're_123',
    EMAIL_FROM: 'hello@example.test',
    ADMIN_NOTIFICATION_EMAIL: 'owner@example.test',
  });
  const { warnings, logger } = captureLogger();
  validateEnv({ logger });
  assert.ok(warnings.some((line) => /EMAIL_REPLY_TO is not set/.test(line) && /ADMIN_NOTIFICATION_EMAIL/.test(line)));
  assert.equal(warnings.some((line) => /Resend email is not configured/.test(line)), false);

  process.env.EMAIL_REPLY_TO = 'reply@example.test';
  const second = captureLogger();
  validateEnv({ logger: second.logger });
  assert.equal(second.warnings.some((line) => /EMAIL_REPLY_TO/.test(line)), false);
});

test('SMTP/Nodemailer provider reports configured with SMTP env and does not warn about Resend webhooks', () => {
  setBase({
    EMAIL_PROVIDER: 'smtp',
    SMTP_HOST: 'smtp.gmail.com',
    SMTP_PORT: '465',
    SMTP_SECURE: 'true',
    SMTP_USER: 'owner@gmail.com',
    SMTP_PASS: 'app-password',
    EMAIL_FROM: 'Portfolio <owner@gmail.com>',
    ADMIN_NOTIFICATION_EMAIL: 'owner@gmail.com',
    EMAIL_REPLY_TO: 'owner@gmail.com',
    TURNSTILE_SECRET_KEY: 'ts',
    CAL_WEBHOOK_SECRET: 'cal',
    CLOUDINARY_CLOUD_NAME: 'cloud',
    CLOUDINARY_API_KEY: 'key',
    CLOUDINARY_API_SECRET: 'secret',
    GITHUB_TOKEN: 'ghp_x',
  });
  const { warnings, logger } = captureLogger();
  const status = validateEnv({ logger });
  assert.equal(status.email, true);
  assert.equal(warnings.length, 0);

  delete process.env.SMTP_PASS;
  const missing = captureLogger();
  assert.equal(validateEnv({ logger: missing.logger }).email, false);
  assert.ok(missing.warnings.some((line) => /SMTP email is not configured/.test(line) && /SMTP_PASS/.test(line)));
});

test('EMAIL_PROVIDER and SMTP_PORT are validated when set', () => {
  setBase({ EMAIL_PROVIDER: 'sendmail' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /EMAIL_PROVIDER must be either "resend" or "smtp"/);

  setBase({ EMAIL_PROVIDER: 'smtp', SMTP_PORT: '70000' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /SMTP_PORT must be a whole number between 1 and 65535/);

  setBase({ SMTP_PORT: '587', SMTP_SECURE: 'maybe' });
  assert.throws(() => validateEnv({ logger: { warn() {} } }), /SMTP_SECURE must be true or false/);
});

test('cookieSameSite accepts lax, strict or none and falls back to lax', () => {
  delete process.env.COOKIE_SAMESITE;
  assert.equal(cookieSameSite(), 'lax');
  process.env.COOKIE_SAMESITE = 'Strict';
  assert.equal(cookieSameSite(), 'strict');
  process.env.COOKIE_SAMESITE = 'none';
  assert.equal(cookieSameSite(), 'none');
  process.env.COOKIE_SAMESITE = 'invalid-value';
  assert.equal(cookieSameSite(), 'lax');
});

test('getEnv treats empty strings as missing and helpers read NODE_ENV', () => {
  delete process.env.SOME_EMPTY_VALUE;
  assert.equal(getEnv('SOME_EMPTY_VALUE', 'fallback'), 'fallback');
  process.env.SOME_EMPTY_VALUE = '';
  assert.equal(getEnv('SOME_EMPTY_VALUE', 'fallback'), 'fallback');
  process.env.SOME_EMPTY_VALUE = 'value';
  assert.equal(getEnv('SOME_EMPTY_VALUE', 'fallback'), 'value');
  delete process.env.SOME_EMPTY_VALUE;

  process.env.NODE_ENV = 'production';
  assert.equal(isProduction(), true);
  assert.equal(isTest(), false);
  process.env.NODE_ENV = 'test';
  assert.equal(isProduction(), false);
  assert.equal(isTest(), true);
});
