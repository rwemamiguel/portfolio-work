// The portfolio uses one fixed identity: dark mode, black + white.
// There is no light mode and no accent customiser - these helpers keep the
// document attributes and CSS variables aligned with src/index.css.

export const BRAND = Object.freeze({
  primary: '#FFFFFF',
  deep: '#E4E4E7',
  pageBackground: '#09090B',
  card: '#18181B',
  surface: '#141416',
  surfaceStrong: '#27272A',
  text: '#F4F4F5',
  secondary: '#A1A1AA',
  muted: '#71717A',
  border: '#27272A',
  success: '#E4E4E7',
  warning: '#A1A1AA',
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
  root.style.setProperty('--c-orange-yellow', channels(BRAND.deep));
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
