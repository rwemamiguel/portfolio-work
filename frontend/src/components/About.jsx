import { resolveMediaUrl } from '../lib/media.js';

/**
 * About
 *
 * Editorial profile section: photo, bio, problem-solving approach, strengths, engineering
 * focus/philosophy and interests. Everything is driven by Website Settings; optional blocks
 * stay hidden when their field is empty.
 */
function resolveImageUrl(url) {
  return resolveMediaUrl(url) || '/images/profile.jpg';
}

export default function About({ settings }) {
  const bio = settings?.bio || '';
  const approach = settings?.approach || '';
  const strengths = Array.isArray(settings?.strengths) ? settings.strengths.filter(Boolean) : [];
  const engineeringFocus = settings?.engineeringFocus || '';
  const engineeringPhilosophy = settings?.engineeringPhilosophy || '';
  const interests = settings?.interests || '';
  const photoUrl = resolveImageUrl(settings?.photoUrl);
  const location = settings?.location || '';

  return (
    <section id="about" className="relative overflow-hidden border-t border-secondgrey/70">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-28">
        <div className="mb-12 flex items-center gap-3">
          <span className="inline-grid h-7 min-w-7 place-items-center rounded-full bg-teal-deep px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white shadow-[0_8px_18px_-10px_rgba(17,94,89,0.9)]">01</span>
          <h2 className="reveal font-display text-3xl font-semibold tracking-tight text-whitish sm:text-4xl">About</h2>
          <span className="h-px flex-1 bg-gradient-to-r from-secondgrey to-transparent" />
        </div>

        <div className="grid items-start gap-12 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-20">
          {/* Profile image */}
          <div className="group relative isolate max-w-[340px] animate-enter">
            <div aria-hidden="true" className="absolute -inset-2.5 -z-10 rounded-[1.25rem] bg-gradient-to-br from-mint via-white to-teal/10 opacity-80 blur-[1px]" />
            <div className="relative aspect-square overflow-hidden rounded-3xl border border-white/80 bg-surface-0 shadow-soft">
              <img
                src={photoUrl}
                alt={settings?.fullName ? 'Portrait of ' + settings.fullName : 'Profile photo'}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                onError={function (event) {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = '/images/profile.jpg';
                }}
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-3xl shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]" />
              <span className="absolute bottom-0 left-0 h-1 w-0 rounded-r-full bg-gradient-to-r from-teal-deep to-teal transition-all duration-500 group-hover:w-full" />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">
              <span>Profile / 01</span>
              {location && <span className="rounded-full border border-secondgrey/70 bg-white/80 px-2.5 py-1 text-teal-deep shadow-[0_6px_16px_-12px_rgba(36,50,71,0.5)]">{location}</span>}
            </div>

            <span aria-hidden="true" className="pointer-events-none absolute -right-3 -top-3 h-8 w-8 rounded-tr-2xl border-r-2 border-t-2 border-teal/25" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-3 -left-3 h-8 w-8 rounded-bl-2xl border-b-2 border-l-2 border-teal/20" />
          </div>

          {/* Content */}
          <div className="max-w-3xl">
            {bio && (
              <div className="mb-8">
                <span className="inline-flex items-center gap-2 rounded-full border border-teal/15 bg-mint-soft px-3 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-teal-deep">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                  Who I am
                </span>
                <p className="mt-5 max-w-2xl font-display text-xl leading-relaxed tracking-tight text-whitish sm:text-2xl">{bio}</p>
              </div>
            )}

            {approach && (
              <p className="mb-8 max-w-2xl border-l-2 border-teal/25 pl-4 text-sm leading-7 text-lightgrey">
                {approach}
              </p>
            )}

            {strengths.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {strengths.slice(0, 6).map(function (strength, index) {
                  return (
                    <div
                      key={strength + '-' + index}
                      className="group/strength rounded-2xl border border-secondgrey/70 bg-white/80 p-4 shadow-[0_12px_30px_-26px_rgba(36,50,71,0.45)] transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-teal/30 hover:bg-white hover:shadow-card"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-surface-0 font-mono text-[9px] text-lightgrey transition-colors duration-300 group-hover/strength:bg-mint group-hover/strength:text-teal-deep">0{index + 1}</span>
                        <span className="h-1.5 w-1.5 rounded-full bg-secondgrey transition-colors duration-300 group-hover/strength:bg-teal" />
                      </div>
                      <p className="font-mono text-xs leading-relaxed text-teal-deep">{strength}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {(engineeringFocus || engineeringPhilosophy) && (
              <div className="mt-8 grid gap-4 lg:grid-cols-2">
                {engineeringFocus && (
                  <div className="rounded-2xl border border-secondgrey/70 bg-white/85 p-5 shadow-[0_12px_30px_-26px_rgba(36,50,71,0.45)]">
                    <p className="mb-2.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">
                      <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
                      Engineering focus
                    </p>
                    <p className="text-sm leading-7 text-lightgrey">{engineeringFocus}</p>
                  </div>
                )}
                {engineeringPhilosophy && (
                  <div className="rounded-2xl border border-teal/15 bg-mint-soft/55 p-5">
                    <p className="mb-2.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">
                      <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
                      Engineering philosophy
                    </p>
                    <p className="whitespace-pre-line text-sm leading-7 text-lightgrey">{engineeringPhilosophy}</p>
                  </div>
                )}
              </div>
            )}

            {interests && (
              <div className="mt-8 flex gap-4 rounded-2xl border border-teal/15 bg-mint-soft/70 p-5">
                <span className="mt-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-teal shadow-[0_8px_18px_-14px_rgba(13,148,136,0.6)]">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M12 3l2.6 5.6L21 9.3l-4.5 4.3 1.1 6.2L12 17l-5.6 2.8 1.1-6.2L3 9.3l6.4-.7z" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div>
                  <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-lightgrey">Beyond the code</p>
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
