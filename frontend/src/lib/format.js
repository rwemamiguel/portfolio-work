const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2024-03" -> "Mar 2024"
export function formatMonth(value) {
  if (!value) return '';
  const raw = String(value);
  if (raw === 'TBD' || raw === 'VERIFY_START_DATE') return 'Dates to confirm';
  const parts = raw.split('-');
  if (parts.length < 2) return raw;
  return (MONTHS[Number(parts[1]) - 1] || '') + ' ' + parts[0];
}

// "2026-11-18T10:00:00Z" -> "Nov 18, 2026"
export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  return MONTHS[date.getMonth()] + ' ' + date.getDate() + ', ' + date.getFullYear();
}

function pad(value) {
  return String(value).padStart(2, '0');
}

// "2026-11-18T10:00:00Z" -> "Nov 18, 2026, 10:00"
export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  return formatDate(value) + ', ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

// "2026-11-18T10:00:00Z" -> "10:05" (today) or "Nov 18, 10:05"
export function formatShortDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  const time = pad(date.getHours()) + ':' + pad(date.getMinutes());
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return time;
  return MONTHS[date.getMonth()] + ' ' + date.getDate() + ', ' + time;
}

// Local calendar date as YYYY-MM-DD (for <input type="date"> defaults and analytics ranges).
export function toDateInput(date) {
  const value = date instanceof Date ? date : new Date(date);
  if (isNaN(value.getTime())) return '';
  return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate());
}

// bytes -> "420 KB" / "1.8 MB"
export function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
