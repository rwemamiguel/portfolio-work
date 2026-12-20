import { API_URL } from '../api/client.js';

/**
 * About
 *
 * Editorial profile section: photo, bio, strengths and interests. Everything is driven
 * by Website Settings; optional blocks stay hidden when their field is empty.
 */
function resolveImageUrl(url) {
  if (!url) return '/images/profile.jpg';
  if (/^(https?:|data:)/i.test(url)) return url;
  return API_URL + (url.charAt(0) === '/' ? url : '/' + url);
}

export default function About({ settings }) {
  const bio = settings?.bio || '';
  const strengths = Array.isArray(settings?.strengths) ? settings.strengths.filter(Boolean) : [];
  const interests = settings?.interests || '';
  const photoUrl = resolveImageUrl(settings?.photoUrl);
  const location = settings?.location || '';

  return (
    <section id="about" className="relative overflow-hidden border-t border-secondgrey">
      <div className="mx-auto max-w-6xl px-6 py-24 sm:py-28">
        <div className="mb-12 flex items-center gap-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-teal">01</span>
          <h2 className="reveal font-display text-3xl font-semibold text-whitish sm:text-4xl">About</h2>
          <span className="h-px flex-1 bg-secondgrey" />
        </div>

        <div className="grid items-start gap-12 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-20">
          {/* Profile image */}
          <div className="group relative">
            <div className="relative aspect-square overflow-hidden border border-secondgrey bg-surface-0 shadow-card">
              <img
                src={photoUrl}
                alt={settings?.fullName ? 'Portrait of ' + settings.fullName : 'Profile photo'}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                onError={function (event) {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = '/images/profile.jpg';
                }}
              />
              <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-teal transition-all duration-500 group-hover:w-full" />
            </div>

            <div className="mt-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">
              <span>Profile / 01</span>
              {location && <span>{location}</span>}
            </div>

            <span className="pointer-events-none absolute -right-2 -top-2 h-8 w-8 border-r border-t border-teal/40" />
            <span className="pointer-events-none absolute -bottom-2 -left-2 h-8 w-8 border-b border-l border-teal/30" />
          </div>

          {/* Content */}
          <div className="max-w-3xl">
            {bio && (
              <div className="mb-8">
                <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-teal-deep">Who I am</span>
                <p className="mt-4 max-w-2xl font-display text-xl leading-relaxed text-whitish sm:text-2xl">{bio}</p>
              </div>
            )}

            {strengths.length > 0 && (
              <div className="border-y border-secondgrey">
                <div className="grid sm:grid-cols-3">
                  {strengths.slice(0, 6).map(function (strength, index) {
                    return (
                      <div
                        key={strength + '-' + index}
                        className="group/strength border-b border-secondgrey px-4 py-5 transition-colors duration-300 last:border-b-0 hover:bg-surface-2 sm:border-b-0 sm:border-r sm:last:border-r-0"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="font-mono text-[9px] text-lightgrey">0{index + 1}</span>
                          <span className="h-1.5 w-1.5 bg-secondgrey transition-colors duration-300 group-hover/strength:bg-teal" />
                        </div>
                        <p className="font-mono text-xs leading-relaxed text-teal-deep">{strength}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {interests && (
              <div className="mt-8 flex gap-4">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 bg-teal" />
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Beyond the code</p>
                  <p className="max-w-2xl text-sm leading-7 text-lightgrey">{interests}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
