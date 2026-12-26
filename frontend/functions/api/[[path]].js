// Cloudflare Pages Function: proxy /api/* to the Render backend.
// The browser talks to /api on the Pages domain, so auth cookies stay first-party
// and the frontend needs no CORS or VITE_API_URL configuration.
const DEFAULT_BACKEND = 'https://portfolio-work-il4a.onrender.com';

export async function onRequest(context) {
  const backend = String(context.env.BACKEND_ORIGIN || DEFAULT_BACKEND).replace(/\/+$/, '');
  const incoming = new URL(context.request.url);
  const target = backend + incoming.pathname + incoming.search;

  const headers = new Headers(context.request.headers);
  // Never forward client-supplied forwarding headers. Cloudflare sets CF-Connecting-IP at
  // the edge, so pass that verified value (and only that value) to the backend.
  headers.delete('host');
  headers.delete('x-forwarded-for');
  headers.delete('x-forwarded-host');
  headers.delete('x-real-ip');
  const clientIp = context.request.headers.get('cf-connecting-ip');
  if (clientIp) headers.set('x-forwarded-for', clientIp);

  const method = context.request.method;
  const init = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') init.body = context.request.body;

  return fetch(target, init);
}
