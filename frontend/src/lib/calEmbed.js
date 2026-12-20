/**
 * Cal.com embed
 *
 * This is Cal.com's own official embed snippet (not a wrapper library --
 * no extra npm dependency needed). Once initCalEmbed() has run once, any
 * element anywhere on the page with a `data-cal-link` attribute
 * automatically opens Cal's booking flow in an in-page modal when clicked --
 * no navigation, no new tab, no external redirect.
 *
 * calLink format: just the Cal.com username/event-type slug, e.g.
 * "rwemamiguel/intro-call" -- not a full URL. normalizeCalLink() below
 * strips a full cal.com URL down to that slug if one gets pasted into
 * Settings instead.
 */
export function initCalEmbed() {
  if (typeof window === 'undefined' || window.Cal) return; // already loaded, or SSR

  (function (C, A, L) {
    let p = function (a, ar) { a.q.push(ar); };
    let d = C.document;
    C.Cal = C.Cal || function () {
      let cal = C.Cal;
      let ar = arguments;
      if (!cal.loaded) {
        cal.ns = {};
        cal.q = cal.q || [];
        d.head.appendChild(d.createElement('script')).src = A;
        cal.loaded = true;
      }
      if (ar[0] === L) {
        const api = function () { p(api, arguments); };
        const namespace = ar[1];
        api.q = api.q || [];
        if (typeof namespace === 'string') {
          cal.ns[namespace] = cal.ns[namespace] || api;
          p(cal.ns[namespace], ar);
          p(cal, ['initNamespace', namespace]);
        } else {
          p(cal, ar);
        }
        return;
      }
      p(cal, ar);
    };
  })(window, 'https://app.cal.com/embed/embed.js', 'init');

  window.Cal('init', { origin: 'https://cal.com' });

  // Matches the site's fixed light teal identity - never Cal's dark theme.
  window.Cal('ui', {
    theme: 'light',
    cssVarsPerTheme: {
      light: { 'cal-brand': '#0D9488' },
      dark: { 'cal-brand': '#0D9488' },
    },
    styles: { branding: { brandColor: '#0D9488' } },
    hideEventTypeDetails: false,
    layout: 'month_view',
  });
}

/**
 * Accepts either a bare slug ("username/event") or a full URL
 * ("https://cal.com/username/event") and always returns the bare slug
 * data-cal-link expects, so it doesn't matter which format ends up saved
 * in Settings.
 */
export function normalizeCalLink(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  const match = trimmed.match(/cal\.com\/(.+)$/);
  if (match) return match[1].replace(/\/$/, '');
  if (trimmed.startsWith('http')) return null; // some other external URL, not a Cal link
  return trimmed.replace(/^\/+|\/+$/g, '') || null;
}
