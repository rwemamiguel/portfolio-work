// The frontend address(es) allowed to call the API and open sockets. Set FRONTEND_URL in .env.
export function allowedOrigins() {
  const raw = process.env.FRONTEND_URL || 'http://localhost:5173,http://127.0.0.1:5173';
  return raw
    .split(',')
    .map(function (url) {
      return url.trim().replace(/\/$/, '');
    })
    .filter(Boolean);
}

export function isAllowedOrigin(origin) {
  if (!origin) return false;
  const normalized = String(origin).replace(/\/$/, '');
  return allowedOrigins().indexOf(normalized) !== -1;
}
