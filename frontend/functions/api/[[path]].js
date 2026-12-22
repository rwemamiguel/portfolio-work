// Cloudflare Pages Function: proxy /api/* to the Render backend.
// The browser talks to /api on the Pages domain, so auth cookies stay first-party
// and the frontend needs no CORS or VITE_API_URL configuration.
const DEFAULT_BACKEND = 'https://portfolio-work-il4a.onrender.com';

export async function onRequest(context) {
  const backend = String(context.env.BACKEND_ORIGIN || DEFAULT_BACKEND).replace(/\/+$/, '');
  const incoming = new URL(context.request.url);
  const target = backend + incoming.pathname + incoming.search;

  const headers = new Headers(context.request.headers);
  headers.delete('host');

  const method = context.request.method;
  const init = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') init.body = context.request.body;

  return fetch(target, init);
}
