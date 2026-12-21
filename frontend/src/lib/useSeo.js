import { useEffect } from 'react';

function metaTags(attribute, key) {
  return document.head.querySelectorAll('meta[' + attribute + '="' + key + '"]');
}

function upsertMeta(attribute, key, value) {
  const existing = metaTags(attribute, key);
  if (!value) {
    existing.forEach(function (tag) { tag.remove(); });
    return;
  }
  let tag = existing[0];
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  existing.forEach(function (extra, index) { if (index > 0) extra.remove(); });
  tag.setAttribute('content', value);
}

function upsertCanonical(href) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function absoluteUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.charAt(0) === '/') {
    if (value.startsWith('/uploads/') && import.meta.env.VITE_API_URL) {
      return String(import.meta.env.VITE_API_URL).replace(/\/+$/, '') + value;
    }
    return window.location.origin + value;
  }
  return value;
}

/**
 * Sets the page title, description, canonical URL, robots directive and
 * Open Graph / Twitter tags. Works for search engines that execute JavaScript.
 * Link-preview bots (WhatsApp, LinkedIn, Facebook) do not run JavaScript in an
 * SPA, so per-page social previews require prerendering/SSR (see README).
 *
 * options: { title, description, image, type, path, url, siteName, noindex }
 */
export default function useSeo(options) {
  const opts = options || {};
  const title = opts.title;
  const description = opts.description;
  const type = opts.type || 'website';
  const siteName = opts.siteName;
  const noindex = Boolean(opts.noindex);
  const imagePath = opts.image;
  const explicitUrl = opts.url;
  const path = opts.path;

  useEffect(function () {
    const previousTitle = document.title;
    const origin = window.location.origin;
    const canonicalHref = explicitUrl || origin + (path || window.location.pathname);
    const image = imagePath ? absoluteUrl(imagePath) : origin + '/images/profile.jpg';

    if (title) document.title = title;
    upsertMeta('name', 'description', description);
    upsertCanonical(canonicalHref);

    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:url', canonicalHref);
    upsertMeta('property', 'og:image', image);
    upsertMeta('property', 'og:site_name', siteName);

    upsertMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', image);
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');

    return function () {
      document.title = previousTitle;
    };
  }, [title, description, type, imagePath, explicitUrl, path, siteName, noindex]);
}
