import { isProduction } from '../config/env.js';

// Server-side Cloudflare Turnstile validation. When no secret is configured we only allow
// submissions outside production (local development / tests), and reject in production so a
// misconfigured deployment cannot silently lose bot protection.
export async function verifyTurnstile(token, remoteIp) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (isProduction()) return { ok: false, error: 'not-configured' };
    return { ok: true, skipped: true };
  }
  if (!token || typeof token !== 'string' || token.length > 4096) {
    return { ok: false, error: 'missing-token' };
  }

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', remoteIp);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(function () {
      return {};
    });
    if (data.success) return { ok: true };
    const codes = Array.isArray(data['error-codes']) ? data['error-codes'] : [];
    return { ok: false, error: codes.join(',') || 'failed' };
  } catch (err) {
    return { ok: false, error: 'verification-unavailable' };
  }
}

export default { verifyTurnstile };
