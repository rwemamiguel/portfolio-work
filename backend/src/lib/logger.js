// Tiny structured logger. Never pass secrets or raw message bodies into metadata.

const SENSITIVE = /secret|password|token|authorization|cookie|key/i;

function redact(value, depth = 0) {
  if (value === null || value === undefined || typeof value !== 'object' || depth > 3) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = SENSITIVE.test(key) ? '[redacted]' : redact(item, depth + 1);
  }
  return out;
}

function write(level, message, meta) {
  const entry = { time: new Date().toISOString(), level, message };
  if (meta && Object.keys(meta).length > 0) entry.meta = redact(meta);
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  info(message, meta) {
    write('info', message, meta);
  },
  warn(message, meta) {
    write('warn', message, meta);
  },
  error(message, meta) {
    write('error', message, meta);
  },
};

export default logger;
