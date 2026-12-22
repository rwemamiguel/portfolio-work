// The portfolio uses one fixed identity: dark mode with an acid-lime accent.
// The admin dashboard uses its own scoped navy + indigo tokens in src/index.css (.admin-ui).
export const BRAND = Object.freeze({
  primary: '#C6F432',
  deep: '#A3D11B',
  pageBackground: '#08090C',
  card: '#111216',
  surface: '#0D0E11',
  surfaceStrong: '#1B1D23',
  text: '#F5F5F4',
  secondary: '#9CA3AF',
  muted: '#6B7280',
  border: '#23252B',
  success: '#4ADE80',
  warning: '#FBBF24',
  error: '#F87171',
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
  root.setAttribute('data-theme', 'dark');
  root.style.colorScheme = 'dark';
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
  root.style.setProperty('--c-orange-yellow', channels(BRAND.primary));
  root.style.setProperty('--c-success', channels(BRAND.success));
  root.style.setProperty('--c-warning', channels(BRAND.warning));
  root.style.setProperty('--c-error', channels(BRAND.error));
  try {
    localStorage.removeItem('theme'); // drop any old light/teal cached theme
  } catch (err) {
    /* storage blocked */
  }
}

export function applyCachedTheme() {
  applyTheme();
}
