// The portfolio uses one fixed identity: light mode, White + Teal + Mint.
// There is no dark mode and no accent customiser - these helpers keep the
// document attributes and CSS variables aligned with src/index.css.

export const BRAND = Object.freeze({
  primary: '#0D9488',
  deep: '#115E59',
  pageBackground: '#F7FCFB',
  card: '#FFFFFF',
  surface: '#EEF8F6',
  surfaceStrong: '#D9F3EE',
  text: '#243247',
  secondary: '#64748B',
  muted: '#94A3B8',
  border: '#E2E8F0',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
});

function channels(hex) {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ].join(' ');
}

export function applyTheme() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', 'light');
  root.style.colorScheme = 'light';
  // Set every token explicitly so a stale cached value from an older version can never linger.
  root.style.setProperty('--c-slate', channels(BRAND.pageBackground));
  root.style.setProperty('--c-whitish', channels(BRAND.text));
  root.style.setProperty('--c-lightgrey', channels(BRAND.secondary));
  root.style.setProperty('--c-muted', channels(BRAND.muted));
  root.style.setProperty('--c-secondgrey', channels(BRAND.border));
  root.style.setProperty('--c-surface-0', channels(BRAND.surface));
  root.style.setProperty('--c-surface-1', channels(BRAND.card));
  root.style.setProperty('--c-surface-2', channels(BRAND.surfaceStrong));
  root.style.setProperty('--c-orange', channels(BRAND.primary));
  root.style.setProperty('--c-orange-deep', channels(BRAND.deep));
  root.style.setProperty('--c-orange-yellow', channels(BRAND.deep));
  root.style.setProperty('--c-success', channels(BRAND.success));
  root.style.setProperty('--c-warning', channels(BRAND.warning));
  root.style.setProperty('--c-error', channels(BRAND.error));
  try {
    localStorage.removeItem('theme'); // drop any old dark/orange cached theme
  } catch (err) {
    /* storage blocked */
  }
}

export function applyCachedTheme() {
  applyTheme();
}
