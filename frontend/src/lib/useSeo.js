
import { useEffect } from 'react';

const SITE_URL = 'https://miguelrw.pages.dev';

const DEFAULT_TITLE = 'Miguel Rwema | Software Engineer';

const DEFAULT_DESCRIPTION =
  'Miguel Rwema is a Software Engineer from Rwanda, building modern web applications, backend systems and digital solutions.';

const DEFAULT_IMAGE = SITE_URL + '/images/profile.jpg';

function metaTags(attribute, key) {
  return document.head.querySelectorAll(
    'meta[' + attribute + '="' + key + '"]'
  );
}

function upsertMeta(attribute, key, value) {
  const existing = metaTags(attribute, key);

  if (!value) {
    existing.forEach(function (tag) {
      tag.remove();
    });
    return;
  }

  let tag = existing[0];

  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }

  existing.forEach(function (extra, index) {
    if (index > 0) extra.remove();
  });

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

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  if (value.charAt(0) === '/') {
    if (value.startsWith('/uploads/') && import.meta.env.VITE_API_URL) {
      return (
        String(import.meta.env.VITE_API_URL).replace(/\/+$/, '') + value
      );
    }

    return SITE_URL + value;
  }

  return value;
}

/**
 * Manages page metadata for search engines and social sharing.
 *
 * options:
 * {
 *   title,
 *   description,
 *   image,
 *   type,
 *   path,
 *   url,
 *   siteName,
 *   noindex
 * }
 */
export default function useSeo(options) {
  const opts = options || {};

  const title = opts.title || DEFAULT_TITLE;
  const description = opts.description || DEFAULT_DESCRIPTION;
  const type = opts.type || 'website';
  const siteName = opts.siteName || 'Miguel Rwema';
  const noindex = Boolean(opts.noindex);

  const image = opts.image
    ? absoluteUrl(opts.image)
    : DEFAULT_IMAGE;

  const canonicalHref =
    opts.url || SITE_URL + (opts.path || window.location.pathname);

  useEffect(
    function () {
      document.title = title;

      upsertMeta('name', 'description', description);
      upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');

      upsertCanonical(canonicalHref);

      // Open Graph metadata
      upsertMeta('property', 'og:type', type);
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', description);
      upsertMeta('property', 'og:url', canonicalHref);
      upsertMeta('property', 'og:image', image);
      upsertMeta('property', 'og:site_name', siteName);

      // Twitter / X metadata
      upsertMeta('name', 'twitter:card', 'summary_large_image');
      upsertMeta('name', 'twitter:title', title);
      upsertMeta('name', 'twitter:description', description);
      upsertMeta('name', 'twitter:image', image);

    },
    [
      title,
      description,
      type,
      siteName,
      image,
      canonicalHref,
      noindex,
    ]
  );
}
