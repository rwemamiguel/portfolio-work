// Email transport configuration shared by startup validation and the mailer.
// Resend stays the default so existing deployments keep working unchanged;
// SMTP (Nodemailer) is opt-in with EMAIL_PROVIDER=smtp.

export const EMAIL_PROVIDERS = ['resend', 'smtp'];

export function emailProvider() {
  const value = String(process.env.EMAIL_PROVIDER || 'resend').trim().toLowerCase();
  return value === 'smtp' ? 'smtp' : 'resend';
}

export function emailProviderValid() {
  const value = String(process.env.EMAIL_PROVIDER || 'resend').trim().toLowerCase();
  return EMAIL_PROVIDERS.includes(value);
}

export function smtpPort() {
  const parsed = Number(String(process.env.SMTP_PORT || '').trim());
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : 587;
}

export function smtpSecure(port = smtpPort()) {
  const value = String(process.env.SMTP_SECURE || '').trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(value)) return true;
  if (['0', 'false', 'no', 'off'].includes(value)) return false;
  return port === 465;
}

export function smtpRequireTls(secure = smtpSecure()) {
  const value = String(process.env.SMTP_REQUIRE_TLS || '').trim().toLowerCase();
  if (['0', 'false', 'no', 'off'].includes(value)) return false;
  if (['1', 'true', 'yes', 'on'].includes(value)) return true;
  // Non-secure SMTP starts plain and must upgrade via STARTTLS so credentials and
  // message bodies are never sent in clear text. Port 465 is TLS from connection start.
  return !secure;
}

function smtpMissing() {
  const missing = [];
  if (!process.env.SMTP_HOST) missing.push('SMTP_HOST');
  if (!process.env.SMTP_USER) missing.push('SMTP_USER');
  if (!process.env.SMTP_PASS) missing.push('SMTP_PASS');
  if (!process.env.EMAIL_FROM) missing.push('EMAIL_FROM');
  return missing;
}

export function emailConfigMissing() {
  if (emailProvider() === 'smtp') {
    const missing = smtpMissing();
    if (!process.env.ADMIN_NOTIFICATION_EMAIL) missing.push('ADMIN_NOTIFICATION_EMAIL');
    return missing;
  }
  const missing = [];
  if (!process.env.RESEND_API_KEY) missing.push('RESEND_API_KEY');
  if (!process.env.EMAIL_FROM) missing.push('EMAIL_FROM');
  if (!process.env.ADMIN_NOTIFICATION_EMAIL) missing.push('ADMIN_NOTIFICATION_EMAIL');
  return missing;
}

export function emailConfigError() {
  const missing = emailConfigMissing();
  return missing.length > 0 ? missing[0] + ' is not configured.' : '';
}

export function replyConfigMissing() {
  if (emailProvider() === 'smtp') return smtpMissing();
  const missing = [];
  if (!process.env.RESEND_API_KEY) missing.push('RESEND_API_KEY');
  if (!process.env.EMAIL_FROM) missing.push('EMAIL_FROM');
  return missing;
}

export function replyConfigError() {
  const missing = replyConfigMissing();
  return missing.length > 0 ? missing[0] + ' is not configured.' : '';
}

export function emailConfigured() {
  return emailConfigMissing().length === 0;
}
