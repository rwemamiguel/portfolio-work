// Cloudflare Pages Function: proxy /uploads/* to the Render backend so uploaded
// images and the generated resume keep working from the Pages domain.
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
