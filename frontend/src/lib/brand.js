// Public profile identity helpers.
//
// The portfolio database was originally seeded with the name "Rwema Miguel".
// The preferred display name is "Miguel Rwema", so normalise legacy data on the
// way into the UI. That keeps the live site correct even before the backend
// migration runs, and the admin form then saves the corrected value.

export const DEFAULT_SOCIAL_LINKS = {
  githubUrl: 'https://github.com/rwemamiguel',
  linkedinUrl: 'https://www.linkedin.com/in/rwemamiguel/',
  twitterUrl: 'https://x.com/miguel_rw1',
  instagramUrl: 'https://www.instagram.com/rwema_miguel/',
};

export function normalizeFullName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return '';
  if (/^rwema\s+miguel$/i.test(name)) return 'Miguel Rwema';
  return name;
}

export function normalizePersonText(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/\bRwema\s+Miguel\b/gi, 'Miguel Rwema');
}

export function normalizeSettings(settings) {
  if (!settings || typeof settings !== 'object') return settings;
  const next = { ...settings };
  if (typeof next.fullName === 'string') next.fullName = normalizeFullName(next.fullName);
  if (typeof next.heroIntro === 'string') next.heroIntro = normalizePersonText(next.heroIntro);
  if (typeof next.bio === 'string') next.bio = normalizePersonText(next.bio);
  if (typeof next.seoTitle === 'string') next.seoTitle = normalizePersonText(next.seoTitle);
  if (typeof next.seoDescription === 'string') next.seoDescription = normalizePersonText(next.seoDescription);

  // Fill missing social profiles from the public identity links so the contact
  // section and hero rail always show the complete set of profiles.
  Object.keys(DEFAULT_SOCIAL_LINKS).forEach(function (key) {
    if (typeof next[key] !== 'string' || !next[key].trim()) next[key] = DEFAULT_SOCIAL_LINKS[key];
  });

  return next;
}
