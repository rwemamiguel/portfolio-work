const BOT_PATTERN =
  /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|headlesschrome|lighthouse|python-requests|curl\/|wget\/|go-http-client|axios\/|node-fetch/i;

export function isBotUserAgent(userAgent) {
  if (!userAgent) return false;
  return BOT_PATTERN.test(String(userAgent));
}

export function deviceFromUa(userAgent) {
  const ua = String(userAgent || '');
  if (!ua) return 'other';
  if (/ipad|tablet|playbook|silk|kindle/i.test(ua)) return 'tablet';
  if (/android/i.test(ua) && !/mobile/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|windows phone|android/i.test(ua)) return 'mobile';
  if (/windows|macintosh|mac os x|linux|cros/i.test(ua)) return 'desktop';
  return 'other';
}

export function sourceFromReferrer(referrer, ownHost) {
  if (!referrer) return 'direct';
  let host;
  try {
    host = new URL(referrer).hostname.replace(/^www\./i, '').toLowerCase();
  } catch (err) {
    return 'direct';
  }
  if (ownHost && host === String(ownHost).replace(/^www\./i, '').toLowerCase()) return 'internal';
  if (host === 'github.com' || host.endsWith('.github.com')) return 'github';
  if (host.includes('linkedin.')) return 'linkedin';
  if (host === 'x.com' || host === 'twitter.com' || host.endsWith('.twitter.com')) return 'x';
  if (host.includes('google.')) return 'google';
  if (host.includes('bing.com')) return 'bing';
  if (host.includes('duckduckgo.com')) return 'duckduckgo';
  if (host.includes('facebook.com')) return 'facebook';
  if (host.includes('instagram.com')) return 'instagram';
  if (host.includes('reddit.com')) return 'reddit';
  if (host.includes('youtube.com')) return 'youtube';
  if (host === 'cal.com' || host.endsWith('.cal.com')) return 'cal';
  return host;
}

export function safeReferrer(referrer, ownHost) {
  if (!referrer) return '';
  try {
    const url = new URL(referrer);
    const source = sourceFromReferrer(referrer, ownHost);
    if (source === 'internal') return '';
    return (url.hostname + url.pathname).slice(0, 200);
  } catch (err) {
    return '';
  }
}
