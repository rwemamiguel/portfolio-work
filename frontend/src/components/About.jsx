import { resolveMediaUrl } from '../lib/media.js';

/**
 * About
 *
 * Editorial profile section matching the reference: acid label, framed portrait, large
 * bio headline, real portfolio counts and the supporting strengths / focus blocks.
 * Everything is driven by Website Settings; optional blocks stay hidden when empty.
 */
function resolveImageUrl(url) {
  return resolveMediaUrl(url) || '/images/profile.jpg';
}

function StatTile({ icon, value, label }) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-white/[0.07] bg-[#101114] px-4 py-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-acid/20 bg-acid/[0.08] text-acid" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-semibold leading-none tracking-tight text-white">{value}</p>
        <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-lightgrey">{label}</p>
      </div>
    </div>
  );
}

const CodeIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 9l-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12" />
  </svg>
);
const LayersIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5" />
  </svg>
);
const StarIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l2.6 5.6L21 9.3l-4.5 4.3 1.1 6.2L12 17l-5.6 2.8 1.1-6.2L3 9.3l6.4-.7z" />
  </svg>
);

export default function About({ settings, projectCount = 0, skillCount = 0, experienceCount = 0 }) {
  const bio = settings?.bio || '';
  const approach = settings?.approach || '';
  const strengths = Array.isArray(settings?.strengths) ? settings.strengths.filter(Boolean) : [];
  const engineeringFocus = settings?.engineeringFocus || '';
  const engineeringPhilosophy = settings?.engineeringPhilosophy || '';
  const interests = settings?.interests || '';
  const photoUrl = resolveImageUrl(settings?.photoUrl);
  const location = settings?.location || '';
  const fullName = settings?.fullName || '';

  // Highlight the closing words of the bio in acid lime, like the reference headline.
  const words = bio.trim().split(/\s+/).filter(Boolean);
  const highlightCount = words.length > 4 ? Math.min(3, Math.ceil(words.length * 0.18)) : 0;
  const bioLead = highlightCount > 0 ? words.slice(0, words.length - highlightCount).join(' ') : bio;
  const bioTail = highlightCount > 0 ? words.slice(words.length - highlightCount).join(' ') : '';

  return (
    <section id="about" className="relative overflow-hidden border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="grid items-start gap-10 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
          {/* Profile column */}
          <div className="animate-enter">
            <p className="mb-6 flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
              <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
              About me
            </p>

            <div className="group relative flex gap-4">
              <span aria-hidden="true" className="w-[3px] shrink-0 rounded-full bg-gradient-to-b from-acid via-acid/50 to-transparent" />
              <div className="relative w-full max-w-[300px]">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-white/10 bg-surface-0 shadow-soft">
                  <img
                    src={photoUrl}
                    alt={fullName ? 'Portrait of ' + fullName : 'Profile photo'}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                    onError={function (event) {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = '/images/profile.jpg';
                    }}
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" />
                  {location && (
                    <span className="absolute bottom-3 left-3 rounded-md border border-white/10 bg-black/55 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-200 backdrop-blur">
                      {location}
                    </span>
                  )}
                </div>
                <span aria-hidden="true" className="pointer-events-none absolute -right-2 -top-2 h-7 w-7 rounded-tr-lg border-r-2 border-t-2 border-acid/60" />
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-2 -left-2 h-7 w-7 rounded-bl-lg border-b-2 border-l-2 border-white/15" />
              </div>
            </div>
          </div>

          {/* Content column */}
          <div className="max-w-4xl">
            {bio && (
              <h2 className="reveal font-display text-[1.7rem] font-medium leading-[1.35] tracking-[-0.02em] text-neutral-200 sm:text-[2rem] lg:text-[2.15rem]">
                I&apos;m <span className="font-semibold text-white">{fullName || 'a developer'}</span>, {bioLead}
                {bioTail && <span className="text-acid"> {bioTail}</span>}
              </h2>
            )}

            {approach && (
              <p className="mt-6 max-w-3xl border-l-2 border-acid/40 pl-4 text-sm leading-7 text-lightgrey">
                {approach}
              </p>
            )}

            {/* Real portfolio counts - no invented claims */}
            <div className="mt-9 grid gap-3 sm:grid-cols-3">
              <StatTile icon={CodeIcon} value={String(Number(projectCount) || 0).padStart(2, '0')} label="Projects delivered" />
              <StatTile icon={LayersIcon} value={String(Number(experienceCount) || 0).padStart(2, '0')} label="Experience entries" />
              <StatTile icon={StarIcon} value={String(Number(skillCount) || 0).padStart(2, '0')} label="Skills & tools" />
            </div>

            {strengths.length > 0 && (
              <div className="mt-8">
                <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">Core strengths</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {strengths.slice(0, 6).map(function (strength, index) {
                    return (
                      <div
                        key={strength + '-' + index}
                        className="group/strength rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid/35 hover:bg-acid/[0.04]"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="font-mono text-[10px] font-medium text-acid">0{index + 1}</span>
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/15 transition-colors duration-300 group-hover/strength:bg-acid" />
                        </div>
                        <p className="text-xs leading-6 text-neutral-200">{strength}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(engineeringFocus || engineeringPhilosophy) && (
              <div className="mt-6 grid gap-4 lg:grid-cols-2">
                {engineeringFocus && (
                  <div className="rounded-xl border border-white/[0.07] bg-[#101114] p-5">
                    <p className="mb-2.5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-acid">
                      <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden="true" />
                      Engineering focus
                    </p>
                    <p className="text-sm leading-7 text-lightgrey">{engineeringFocus}</p>
                  </div>
                )}
                {engineeringPhilosophy && (
                  <div className="rounded-xl border border-white/[0.07] bg-[#101114] p-5">
                    <p className="mb-2.5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-acid">
                      <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden="true" />
                      Engineering philosophy
                    </p>
                    <p className="whitespace-pre-line text-sm leading-7 text-lightgrey">{engineeringPhilosophy}</p>
                  </div>
                )}
              </div>
            )}

            {interests && (
              <div className="mt-5 flex gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-5">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-acid/20 bg-acid/[0.08] text-acid" aria-hidden="true">
                  <StarIcon />
                </span>
                <div>
                  <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">Beyond the code</p>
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
