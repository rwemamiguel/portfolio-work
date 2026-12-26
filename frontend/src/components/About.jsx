import { normalizeFullName } from '../lib/brand.js';
import { statusInfo } from './StatusBadge.jsx';

/**
 * About
 *
 * Full profile section: bio, approach, engineering focus/philosophy, strengths,
 * professional values, interests, location, status and real portfolio counts.
 * The portrait now lives in the hero, so nothing here repeats the profile image.
 */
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

function InfoCard({ label, children, className = '' }) {
  return (
    <div className={'rounded-xl border border-white/[0.07] bg-[#101114] p-5 ' + className}>
      <p className="mb-2.5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-acid">
        <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden="true" />
        {label}
      </p>
      {children}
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

const PinIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);
const MailIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="6" width="16" height="12" rx="1.5" />
    <path d="M4 7l8 6 8-6" />
  </svg>
);
const BriefcaseIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18" />
  </svg>
);

export default function About({ settings, projectCount = 0, skillCount = 0, experienceCount = 0 }) {
  const bio = settings?.bio || '';
  const approach = settings?.approach || '';
  const strengths = Array.isArray(settings?.strengths) ? settings.strengths.filter(Boolean) : [];
  const values = Array.isArray(settings?.values) ? settings.values.filter(Boolean) : [];
  const engineeringFocus = settings?.engineeringFocus || '';
  const engineeringPhilosophy = settings?.engineeringPhilosophy || '';
  const interests = settings?.interests || '';
  const location = settings?.location || '';
  const email = settings?.email || '';
  const title = settings?.title || '';
  const tagline = settings?.tagline || '';
  const fullName = normalizeFullName(settings?.fullName) || 'Miguel Rwema';
  const status = statusInfo(settings);
  const statusText = settings?.statusText || status.label;

  const facts = [
    title && { icon: BriefcaseIcon, label: 'Role', value: title },
    location && { icon: PinIcon, label: 'Location', value: location },
    { icon: StarIcon, label: 'Availability', value: statusText },
    email && { icon: MailIcon, label: 'Email', value: email, href: 'mailto:' + email },
  ].filter(Boolean);

  return (
    <section id="about" className="relative overflow-hidden border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
            <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
            About me
          </p>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
            {location || 'Remote'} · {status.label}
          </span>
        </div>

        <div className="mt-7 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-12">
          {/* Main editorial biography */}
          <div className="animate-enter">
            <h2 className="reveal max-w-4xl font-display text-[1.75rem] font-medium leading-[1.3] tracking-[-0.02em] text-neutral-200 sm:text-[2.15rem] lg:text-[2.35rem]">
              I&apos;m <span className="font-semibold text-acid">{fullName}</span>
              {title ? <span>, {title}.</span> : <span>.</span>}
              {tagline && <span className="block text-neutral-400"> {tagline}</span>}
            </h2>

            {bio && (
              <p className="mt-6 max-w-4xl text-base leading-8 text-lightgrey">{bio}</p>
            )}

            {approach && (
              <p className="mt-5 max-w-4xl border-l-2 border-acid/40 pl-4 text-sm leading-7 text-neutral-300">
                {approach}
              </p>
            )}

            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile icon={CodeIcon} value={String(Number(projectCount) || 0).padStart(2, '0')} label="Projects delivered" />
              <StatTile icon={LayersIcon} value={String(Number(experienceCount) || 0).padStart(2, '0')} label="Experience entries" />
              <StatTile icon={StarIcon} value={String(Number(skillCount) || 0).padStart(2, '0')} label="Skills & tools" />
            </div>

            {(engineeringFocus || engineeringPhilosophy) && (
              <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
                {engineeringFocus && (
                  <InfoCard label="Engineering focus">
                    <p className="text-sm leading-7 text-lightgrey">{engineeringFocus}</p>
                  </InfoCard>
                )}
                {engineeringPhilosophy && (
                  <InfoCard label="Engineering philosophy">
                    <p className="whitespace-pre-line text-sm leading-7 text-lightgrey">{engineeringPhilosophy}</p>
                  </InfoCard>
                )}
              </div>
            )}

            {(interests || values.length > 0) && (
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                {interests && (
                  <InfoCard label="Interests & focus areas">
                    <p className="text-sm leading-7 text-lightgrey">{interests}</p>
                  </InfoCard>
                )}
                {values.length > 0 && (
                  <InfoCard label="Professional values">
                    <ul className="flex flex-wrap gap-2">
                      {values.map(function (value, index) {
                        return (
                          <li key={value + '-' + index} className="rounded-md border border-acid/20 bg-acid/[0.06] px-2.5 py-1.5 font-mono text-[10px] leading-5 text-neutral-200">
                            {value}
                          </li>
                        );
                      })}
                    </ul>
                  </InfoCard>
                )}
              </div>
            )}
          </div>

          {/* Side column: quick facts + strengths */}
          <aside className="animate-enter space-y-4" style={{ animationDelay: '100ms' }}>
            <div className="rounded-2xl border border-white/[0.08] bg-[#101114] p-5 shadow-card">
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">Quick facts</p>
              <ul className="mt-4 space-y-3">
                {facts.map(function (fact) {
                  const content = (
                    <>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-acid/20 bg-acid/[0.07] text-acid" aria-hidden="true">
                        {fact.icon}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-mono text-[8.5px] uppercase tracking-[0.16em] text-neutral-500">{fact.label}</span>
                        <span className="mt-0.5 block break-words text-sm text-neutral-200">{fact.value}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={fact.label}>
                      {fact.href ? (
                        <a href={fact.href} className="flex items-start gap-3 rounded-lg p-1 transition-colors hover:bg-white/[0.03] hover:text-acid">
                          {content}
                        </a>
                      ) : (
                        <div className="flex items-start gap-3 p-1">{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {strengths.length > 0 && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#101114] p-5 shadow-card">
                <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">Core strengths</p>
                <ul className="mt-4 space-y-2.5">
                  {strengths.map(function (strength, index) {
                    return (
                      <li key={strength + '-' + index} className="flex gap-3 text-sm leading-6 text-neutral-300">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-acid" aria-hidden="true" />
                        <span>{strength}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
