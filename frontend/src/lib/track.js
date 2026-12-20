import { API_URL } from '../api/client.js';
import { getVisitorSession } from './visitor.js';

/**
 * Sends one anonymous analytics event. The visitor identity comes only from the
 * server-signed cookie set by /api/analytics/session; we never send a visitor id.
 * Tracking failures are swallowed so they can never break a visitor action.
 */
export async function trackEvent(payload) {
  if (typeof window === 'undefined') return;
  try {
    await getVisitorSession({ maxAgeMs: 5 * 60 * 1000 });
    const body = { ...payload };
    if (!body.path && window.location && window.location.pathname) body.path = window.location.pathname;
    await fetch(API_URL + '/api/analytics/events', {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    /* analytics is best-effort and must never interrupt the visitor */
  }
}

export default trackEvent;
