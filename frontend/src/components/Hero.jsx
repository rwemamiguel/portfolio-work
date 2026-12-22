import { API_URL } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';
import StatusBadge, { statusInfo } from './StatusBadge.jsx';

function pad2(value) {
  return String(Number(value) || 0).padStart(2, '0');
}

function CodeLine({ number, children }) {
  return (
    <div className="flex gap-3 sm:gap-4">
      <span className="w-4 shrink-0 select-none text-right text-neutral-600" aria-hidden="true">{number}</span>
      <code className="min-w-0 whitespace-pre-wrap break-words">{children}</code>
    </div>
  );
}

function RailLink({ href, label, children, track, trackType, external = true }) {
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      aria-label={label}
      title={label}
      data-track={track}
      data-track-type={trackType}
      className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-neutral-400 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white hover:text-black"
    >
      {children}
    </a>
  );
}

const RAIL_ICONS = {
  github: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.8-1.3-1.8-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.7 1 .7 1.9v2.8c0 .3.2.7.8.6A11.3 11.3 0 0 0 12 .7Z" />
    </svg>
  ),
  linkedin: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="7" y1="10" x2="7" y2="17" strokeLinecap="round" />
      <circle cx="7" cy="7" r="0.6" fill="currentColor" />
      <path d="M11 17v-4.5a2 2 0 0 1 4 0V17" strokeLinecap="round" />
      <line x1="11" y1="10" x2="11" y2="17" strokeLinecap="round" />
    </svg>
  ),
  twitter: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 4l7.5 9.5L4.5 20h2.3l6-6.7 4.7 6.7H20l-8-10.2L18.5 4h-2.3l-5.5 6.1L6 4H4z" strokeLinejoin="round" />
    </svg>
  ),
  discord: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7s1.5-3 8-3 8 3 8 3v10s-1.5 3-8 3-8-3-8-3V7z" strokeLinejoin="round" />
      <path d="M9.5 13.5c.7 0 1.25-.55 1.25-1.25S10.2 11 9.5 11 8.25 11.55 8.25 12.25 8.8 13.5 9.5 13.5zm5 0c.7 0 1.25-.55 1.25-1.25S15.2 11 14.5 11 13.25 11.55 13.25 12.25 13.8 13.5 14.5 13.5z" strokeLinecap="round" />
    </svg>
  ),
  mail: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6h16v12H4z" strokeLinejoin="round" />
      <path d="M4 6l8 6 8-6" strokeLinecap="round" />
    </svg>
  ),
};

export default function Hero({ settings, projectCount, experienceCount, skills, projectsVisible = true, scrollTargetId }) {
  const topSkills = [...(skills || [])]
    .sort(function (a, b) { return Number(b.proficiency || 0) - Number(a.proficiency || 0); })
    .slice(0, 3);

  const fullName = settings?.fullName || 'Portfolio';
  const role = settings?.title || 'Software Engineer';
  const tagline = settings?.tagline || '';
  const intro = settings?.heroIntro || settings?.engineeringFocus || '';
  const resumeHref = resolveMediaUrl(settings?.resumeUrl) || API_URL + '/api/resume';
  const status = statusInfo(settings);
  const location = settings?.location || 'Remote';
  const focus = tagline.indexOf('|') !== -1
    ? tagline.split('|').slice(1).join('|').trim()
    : '';
  const statusValue = settings?.status || 'available';
  const skillCount = (skills || []).length;

  const stats = [
    { value: pad2(projectCount), label: 'Projects' },
    { value: pad2(skillCount), label: 'Skills' },
    { value: pad2(experienceCount), label: 'Experience' },
  ];

  const railLinks = [
    settings?.githubUrl && { key: 'github', href: settings.githubUrl, label: 'GitHub', track: 'Hero - GitHub', trackType: 'github_click' },
    settings?.linkedinUrl && { key: 'linkedin', href: settings.linkedinUrl, label: 'LinkedIn', track: 'Hero - LinkedIn', trackType: 'external_click' },
    settings?.twitterUrl && { key: 'twitter', href: settings.twitterUrl, label: 'X / Twitter', track: 'Hero - Twitter', trackType: 'external_click' },
    settings?.discordUrl && { key: 'discord', href: settings.discordUrl, label: 'Discord', track: 'Hero - Discord', trackType: 'external_click' },
    settings?.email && { key: 'mail', href: 'mailto:' + settings.email, label: 'Email', external: false },
  ].filter(Boolean);

  function scrollTo(id) {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section id="hero" className="relative isolate flex min-h-[calc(100dvh-64px)] flex-col overflow-hidden bg-slate">
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-grid-soft opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_78%)]" />
        <div className="absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full bg-white/[0.06] blur-[130px]" />
        <div className="absolute -bottom-48 -left-40 h-[460px] w-[460px] rounded-full bg-white/[0.035] blur-[120px]" />
        <div className="absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-white/[0.05] blur-[100px]" />
      </div>

      {/* Vertical social rail (large screens) */}
      {railLinks.length > 0 && (
        <div className="pointer-events-none absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 xl:block">
          <div className="pointer-events-auto flex flex-col items-center gap-2.5">
            {railLinks.map(function (link) {
              return (
                <RailLink
                  key={link.key}
                  href={link.href}
                  label={link.label}
                  track={link.track}
                  trackType={link.trackType}
                  external={link.external !== false}
                >
                  {RAIL_ICONS[link.key]}
                </RailLink>
              );
            })}
            <span aria-hidden="true" className="mt-1 h-16 w-px bg-gradient-to-b from-white/25 to-transparent" />
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 sm:px-8 lg:px-10">
        <div className="flex flex-1 items-center py-10 sm:py-12 lg:py-14">
          <div className="grid w-full items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            {/* Left: intro */}
            <div className="max-w-3xl animate-enter">
              <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.28em] text-neutral-500">
                <span className="text-white">//</span> {role}
              </p>
              <StatusBadge settings={settings} />

              <h1 className="font-display text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-6xl lg:text-[4.7rem]">
                <span className="block text-[0.5em] font-medium tracking-[-0.01em] text-neutral-400">Hi, I&apos;m</span>
                <span className="relative inline-block text-gradient-teal">
                  {fullName}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-0 h-1 w-3/5 rounded-full bg-gradient-to-r from-white via-neutral-400 to-transparent"
                  />
                </span>
                <span className="text-white">.</span>
              </h1>

              {tagline && (
                <p className="mt-6 max-w-2xl text-base leading-8 text-neutral-300 sm:text-lg">{tagline}</p>
              )}
              {intro && (
                <p className="mt-3 max-w-xl text-sm leading-7 text-lightgrey/90">{intro}</p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {projectsVisible && (
                  <button
                    type="button"
                    onClick={function () { scrollTo('projects'); }}
                    className="group inline-flex items-center gap-3 rounded-xl bg-white px-6 py-3.5 font-body text-sm font-semibold tracking-wide text-black shadow-[0_16px_34px_-16px_rgba(255,255,255,0.4)] transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:bg-neutral-200 hover:shadow-glow"
                  >
                    <span>View projects</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}

                <a
                  href={resumeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={function () { trackEvent({ type: 'resume_download', label: 'Resume download (hero)' }); }}
                  className="group inline-flex items-center gap-3 rounded-xl border border-white/15 bg-surface-1/70 px-6 py-3.5 font-body text-sm font-semibold tracking-wide text-white backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-white/40 hover:bg-surface-2"
                >
                  <span>Resume</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-y-0.5">
                    <path d="M12 3v12M7 10l5 5 5-5M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </div>

              {/* Real counts only - no invented claims */}
              <div className="mt-9 grid max-w-2xl grid-cols-3 gap-3">
                {stats.map(function (stat) {
                  return (
                    <div
                      key={stat.label}
                      className="rounded-2xl border border-white/10 bg-white/[0.025] px-4 py-4 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.045] sm:px-5 sm:py-5"
                    >
                      <p className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{stat.value}</p>
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-lightgrey">{stat.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: developer profile editor visual */}
            <div className="relative mx-auto w-full max-w-xl animate-enter lg:max-w-none" style={{ animationDelay: '140ms' }}>
              <div aria-hidden="true" className="pointer-events-none absolute -left-8 -top-8 hidden h-32 w-32 text-white/15 sm:block">
                <svg viewBox="0 0 120 120" fill="none">
                  {Array.from({ length: 6 }).map(function (_, row) {
                    return Array.from({ length: 6 }).map(function (__, col) {
                      return <circle key={row + '-' + col} cx={row * 22 + 6} cy={col * 22 + 6} r="1.5" fill="currentColor" />;
                    });
                  })}
                </svg>
              </div>

              <div aria-hidden="true" className="pointer-events-none absolute -bottom-12 -right-10 h-40 w-40 rounded-full border border-dashed border-white/15 animate-spin-slow" />
              <div aria-hidden="true" className="pointer-events-none absolute -left-12 bottom-10 h-28 w-28 rounded-full bg-white/[0.06] blur-2xl" />

              <div className="absolute -left-3 -top-9 z-20 hidden animate-float-slow sm:block" aria-hidden="true">
                <div className="relative grid h-20 w-20 place-items-center rounded-2xl border border-white/15 bg-surface-1/95 shadow-soft backdrop-blur">
                  <div className="grid h-12 w-12 place-items-center rounded-xl border border-white/10 bg-white/[0.05] font-mono text-xl font-medium text-white">&lt;/&gt;</div>
                  <span className="absolute -bottom-2 -right-2 grid h-7 w-7 place-items-center rounded-full border border-white/15 bg-white text-black shadow-card">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
              </div>

              <div className="relative z-10 overflow-hidden rounded-2xl border border-white/12 bg-[#101012]/95 shadow-soft backdrop-blur">
                {/* Window chrome */}
                <div className="flex items-center gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/35" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  </div>
                  <span className="ml-1 truncate font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">developer.profile</span>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.16em] text-neutral-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    live
                  </span>
                </div>

                {/* File tabs */}
                <div className="flex items-center gap-1 border-b border-white/10 bg-black/20 px-3 pt-2" aria-hidden="true">
                  <span className="rounded-t-lg border border-b-[#101012] border-white/10 bg-[#101012] px-3 py-2 font-mono text-[10px] font-medium text-white">
                    profile.ts
                  </span>
                  <span className="px-3 py-2 font-mono text-[10px] text-lightgrey">stack.json</span>
                  <span className="hidden px-3 py-2 font-mono text-[10px] text-lightgrey sm:inline">status.log</span>
                </div>

                {/* Code editor */}
                <div className="p-4 sm:p-5">
                  <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0B0D] p-4 font-mono text-[10.5px] leading-6 text-neutral-300 sm:text-[11px]">
                    <CodeLine number="01">
                      <span className="text-white">const</span> developer = {'{'}
                    </CodeLine>
                    <CodeLine number="02">
                      {'  '}name: <span className="text-neutral-100">&quot;{fullName}&quot;</span>,
                    </CodeLine>
                    <CodeLine number="03">
                      {'  '}role: <span className="text-neutral-100">&quot;{role}&quot;</span>,
                    </CodeLine>
                    <CodeLine number="04">
                      {'  '}location: <span className="text-neutral-100">&quot;{location}&quot;</span>,
                    </CodeLine>
                    {focus && (
                      <CodeLine number="05">
                        {'  '}focus: <span className="text-neutral-100">&quot;{focus}&quot;</span>,
                      </CodeLine>
                    )}
                    <CodeLine number={focus ? '06' : '05'}>
                      {'  '}projects: <span className="font-medium text-white">{pad2(projectCount)}</span>,
                    </CodeLine>
                    <CodeLine number={focus ? '07' : '06'}>
                      {'  '}experience: <span className="font-medium text-white">{pad2(experienceCount)}</span>,
                    </CodeLine>
                    <CodeLine number={focus ? '08' : '07'}>
                      {'  '}skills: <span className="font-medium text-white">{pad2(skillCount)}</span>,
                    </CodeLine>
                    <CodeLine number={focus ? '09' : '08'}>
                      {'  '}status: <span className="text-neutral-100">&quot;{statusValue}&quot;</span>,
                    </CodeLine>
                    <CodeLine number={focus ? '10' : '09'}>
                      {'};'}
                    </CodeLine>
                  </div>

                  {/* Stack chips */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">Core stack</span>
                    {topSkills.length > 0 ? (
                      topSkills.map(function (skill) {
                        return (
                          <span key={skill.id || skill.name} className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-neutral-200">
                            {skill.name}
                          </span>
                        );
                      })
                    ) : (
                      <span className="font-mono text-[10px] text-lightgrey">Not listed yet</span>
                    )}
                  </div>
                </div>

                {/* Status bar */}
                <div className="border-t border-white/10 bg-black/25 px-4 py-3 font-mono text-[10px] sm:px-5">
                  <div className="flex items-center gap-2 text-lightgrey">
                    <span className="text-white">$</span>
                    <span>status --current</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-neutral-200">
                    <span className={'h-1.5 w-1.5 shrink-0 rounded-full ' + status.dot} />
                    <span className="leading-5">{status.label}</span>
                  </div>
                </div>
              </div>

              {topSkills[0] && (
                <div className="absolute -right-5 top-[26%] z-20 hidden animate-float items-center gap-2 rounded-full border border-white/15 bg-surface-1/95 px-3.5 py-2 font-mono text-[10px] text-neutral-200 shadow-card backdrop-blur lg:flex" aria-hidden="true">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[8px] font-semibold text-black">01</span>
                  {topSkills[0].name}
                </div>
              )}
              {topSkills[1] && (
                <div className="absolute -bottom-5 left-8 z-20 hidden animate-float items-center gap-2 rounded-full border border-white/15 bg-surface-1/95 px-3.5 py-2 font-mono text-[10px] text-neutral-200 shadow-card backdrop-blur lg:flex" style={{ animationDelay: '1.2s' }} aria-hidden="true">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[8px] font-semibold text-black">02</span>
                  {topSkills[1].name}
                </div>
              )}

              <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-3 z-20 h-8 w-8 rounded-tr-2xl border-r-2 border-t-2 border-white/20" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-3 -left-3 z-20 h-8 w-8 rounded-bl-2xl border-b-2 border-l-2 border-white/20" />
            </div>
          </div>
        </div>

        {scrollTargetId && (
          <div className="flex justify-center pb-4 sm:pb-5">
            <button
              type="button"
              onClick={function () { scrollTo(scrollTargetId); }}
              aria-label={'Scroll to ' + scrollTargetId}
              className="group flex flex-col items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.28em] text-lightgrey backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-white/30 hover:text-white"
            >
              <span>Scroll to explore</span>
              <span className="animate-bounce-y text-white transition-colors" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 5v14M5 12l7 7 7-7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
