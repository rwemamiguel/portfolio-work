// Central environment helpers. Secrets are only ever read on the server.

export function isProduction() {
  return process.env.NODE_ENV === 'production';
}

export function isTest() {
  return process.env.NODE_ENV === 'test';
}

export function getEnv(name, fallback = '') {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
}

export function cookieSameSite() {
  const value = String(process.env.COOKIE_SAMESITE || 'lax').toLowerCase();
  return ['lax', 'strict', 'none'].includes(value) ? value : 'lax';
}

export function integrationStatus() {
  return {
    email: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.ADMIN_NOTIFICATION_EMAIL),
    turnstile: Boolean(process.env.TURNSTILE_SECRET_KEY),
    calWebhook: Boolean(process.env.CAL_WEBHOOK_SECRET),
    resendWebhook: Boolean(process.env.RESEND_WEBHOOK_SECRET),
    cloudinary: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
    ),
    githubToken: Boolean(process.env.GITHUB_TOKEN),
  };
}

// Fails fast for required settings; warns loudly for optional integrations so the operator
// knows exactly which capabilities are live and which need credentials.
export function validateEnv({ logger = console } = {}) {
  const problems = [];

  if (!process.env.MONGODB_URI) problems.push('MONGODB_URI is required.');
  if (!process.env.JWT_SECRET) {
    problems.push('JWT_SECRET is required.');
  } else if ((process.env.JWT_SECRET || '').length < 32) {
    problems.push('JWT_SECRET must be at least 32 characters long.');
  }

  if (isProduction()) {
    if (!process.env.FRONTEND_URL) problems.push('FRONTEND_URL is required in production.');
  }
  if (String(process.env.ANALYTICS_RETENTION_DAYS || '').trim() !== '') {
    const days = Number(process.env.ANALYTICS_RETENTION_DAYS);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      problems.push('ANALYTICS_RETENTION_DAYS must be a whole number between 1 and 3650.');
    }
  }
  if (String(process.env.ANALYTICS_TIMEZONE || '').trim() !== '') {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: process.env.ANALYTICS_TIMEZONE });
    } catch (err) {
      problems.push('ANALYTICS_TIMEZONE must be a valid IANA timezone such as UTC or Africa/Kigali.');
    }
  }

  if (problems.length > 0) {
    throw new Error('Invalid environment configuration:\n - ' + problems.join('\n - '));
  }

  const status = integrationStatus();
  const optional = [
    ['Resend email', status.email, 'RESEND_API_KEY, EMAIL_FROM, ADMIN_NOTIFICATION_EMAIL'],
    ['Cloudflare Turnstile', status.turnstile, 'TURNSTILE_SECRET_KEY'],
    ['Cal.com webhooks', status.calWebhook, 'CAL_WEBHOOK_SECRET'],
    ['Resend webhooks', status.resendWebhook, 'RESEND_WEBHOOK_SECRET'],
    ['Cloudinary uploads', status.cloudinary, 'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET'],
  ];

  for (const [name, configured, keys] of optional) {
    if (!configured) logger.warn('[config] ' + name + ' is not configured (missing: ' + keys + '). Related features will report that they are not configured.');
  }
  if (status.email && !process.env.EMAIL_REPLY_TO) {
    logger.warn('[config] EMAIL_REPLY_TO is not set; replies will default to ADMIN_NOTIFICATION_EMAIL.');
  }
  if (isProduction() && !status.turnstile) {
    logger.warn('[config] Turnstile is not configured in production: public contact submissions will be rejected until TURNSTILE_SECRET_KEY is set.');
  }

  return status;
}
