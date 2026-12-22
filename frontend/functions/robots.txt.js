// Cloudflare Pages Function: serve the backend-generated robots.txt on the Pages domain.
const DEFAULT_BACKEND = 'https://portfolio-work-il4a.onrender.com';

export async function onRequest(context) {
  const backend = String(context.env.BACKEND_ORIGIN || DEFAULT_BACKEND).replace(/\/+$/, '');
  return fetch(backend + '/robots.txt');
}
