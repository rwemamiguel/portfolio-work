import { API_URL } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';
import { statusInfo } from './StatusBadge.jsx';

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
      className="grid h-8 w-8 place-items-center rounded-md text-neutral-400 transition-all duration-300 hover:-translate-y-0.5 hover:bg-acid/10 hover:text-acid"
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

function WireGlobe() {
  const meridians = [0.2, 0.4, 0.6, 0.8].map(function (ratio) { return 300 * ratio; });
  const latitudes = [0, 45, 90, 135, 180, 225, 270, 315].map(function (deg) {
    const rad = (deg * Math.PI) / 180;
    return { cy: 300 - Math.cos(rad) * 250, rx: Math.max(24, Math.sin(rad) * 250), ry: Math.max(5, Math.sin(rad) * 22) };
  });
  return (
    <svg viewBox="0 0 600 600" className="h-full w-full" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="globe-fill" cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#C6F432" stopOpacity="0.16" />
          <stop offset="62%" stopColor="#C6F432" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#C6F432" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="globe-line" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C6F432" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#C6F432" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#C6F432" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <circle cx="300" cy="300" r="250" fill="url(#globe-fill)" stroke="url(#globe-line)" strokeWidth="1.1" />
      <circle cx="300" cy="300" r="250" fill="url(#globe-fill)" stroke="url(#globe-line)" strokeWidth="0.8" strokeDasharray="2 5" />
      <g className="hero-globe-spin" stroke="url(#globe-line)" strokeWidth="0.8">
        <ellipse cx="300" cy="300" rx="250" ry="62" />
        <ellipse cx="300" cy="300" rx="250" ry="130" />
        <ellipse cx="300" cy="300" rx="250" ry="198" />
        <ellipse cx="300" cy="300" rx="250" ry="248" />
        <ellipse cx="300" cy="300" rx="52" ry="250" />
        <ellipse cx="300" cy="300" rx="108" ry="250" />
        <ellipse cx="300" cy="300" rx="164" ry="250" />
        <ellipse cx="300" cy="300" rx="216" ry="250" />
        <line x1="300" y1="50" x2="300" y2="550" />
        <line x1="50" y1="300" x2="550" y2="300" />
        {latitudes.map(function (line, index) {
          return <ellipse key={index} cx="300" cy={line.cy} rx={line.rx} ry={line.ry} />;
        })}
        {meridians.map(function (rx, index) {
          return <ellipse key={index} cx="300" cy="300" rx={rx} ry="250" />;
        })}
      </g>
      <circle cx="300" cy="300" r="250" stroke="#C6F432" strokeOpacity="0.22" strokeWidth="1" />
    </svg>
  );
}

export default function Hero({ settings, projectCount, experienceCount, skills, projectsVisible = true, scrollTargetId }) {
  const topSkills = [...(skills || [])]
    .sort(function (a, b) { return Number(b.proficiency || 0) - Number(a.proficiency || 0); })
    .slice(0, 6);

  const fullName = (settings?.fullName || 'Portfolio').trim();
  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts[0] || fullName;
  const restName = nameParts.slice(1).join(' ');
  const role = settings?.title || 'Software Engineer';
  const tagline = settings?.tagline || '';
  const intro = settings?.heroIntro || settings?.engineeringFocus || '';
  const resumeHref = resolveMediaUrl(settings?.resumeUrl) || API_URL + '/api/resume';
  const status = statusInfo(settings);
  const location = settings?.location || 'Remote';
  const skillCount = (skills || []).length;

  const focusList = [];
  topSkills.forEach(function (skill) {
    if (skill.category && !focusList.includes(skill.category)) focusList.push(skill.category);
  });
  const focus = focusList.length > 0 ? focusList.slice(0, 3) : ['Full-stack', 'Backend', 'Cloud'];
  const skillNames = topSkills.length > 0
    ? topSkills.map(function (skill) { return skill.name; })
    : ['JavaScript', 'Node.js', 'React'];
  const missionText = (intro || tagline || 'Build fast, reliable web products.').replace(/\s+/g, ' ').trim();
  const mission = missionText.length > 92 ? missionText.slice(0, 89).trimEnd() + '...' : missionText;
  const handle = settings?.githubUsername || (settings?.email ? String(settings.email).split('@')[0] : 'developer');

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

  const workTarget = projectsVisible ? 'projects' : (scrollTargetId || 'about');

  return (
    <section id="hero" className="relative isolate overflow-hidden bg-[#08090C]">
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(60rem_40rem_at_88%_18%,rgba(198,244,50,0.09),transparent_62%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_65%,#08090C_100%)]" />
        <div className="absolute inset-0 bg-grid-acid opacity-30 [mask-image:radial-gradient(ellipse_at_80%_40%,black_5%,transparent_60%)]" />
      </div>

      {/* Wireframe globe matching the reference hero */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-44 top-1/2 -z-10 hidden h-[760px] w-[760px] -translate-y-1/2 opacity-80 lg:block xl:-right-28">
        <div className="absolute inset-12 rounded-full bg-acid/10 blur-[110px]" />
        <WireGlobe />
      </div>

      {/* Vertical social rail (large screens) */}
      {railLinks.length > 0 && (
        <div className="pointer-events-none absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 xl:block">
          <div className="pointer-events-auto flex flex-col items-center gap-2">
            <span aria-hidden="true" className="h-16 w-px bg-gradient-to-b from-acid/60 to-transparent" />
            <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-acid" />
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
            <span aria-hidden="true" className="mt-1 h-24 w-px bg-gradient-to-b from-white/15 to-transparent" />
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col px-5 sm:px-8 lg:px-10">
        <div className="grid items-center gap-12 py-14 sm:py-16 lg:min-h-[calc(100dvh-76px)] lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:py-16 xl:gap-16">
          {/* Left: intro */}
          <div className="relative max-w-2xl animate-enter xl:pl-10">
            <p className="mb-5 font-mono text-xs text-acid sm:text-[13px]">
              <span className="text-neutral-500">&lt;</span> Hello, I&apos;m <span className="text-neutral-500">/&gt;</span>
            </p>

            <h1 className="font-display text-[3.1rem] font-bold uppercase leading-[0.95] tracking-[-0.03em] text-white sm:text-[4.3rem] lg:text-[4.5rem] xl:text-[5.2rem]">
              <span className="block">{firstName}</span>
              {restName && (
                <span className="mt-1 block text-acid">
                  {restName}
                </span>
              )}
            </h1>

            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.24em] text-neutral-200 sm:text-xs">
              {role}
            </p>

            {tagline && (
              <p className="mt-5 max-w-md text-sm leading-7 text-lightgrey sm:text-[15px]">{tagline}</p>
            )}
            {intro && intro !== tagline && (
              <p className="mt-3 max-w-md text-sm leading-7 text-neutral-500">{intro}</p>
            )}

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={function () { scrollTo(workTarget); }}
                className="group inline-flex items-center gap-3 rounded-md bg-acid px-6 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-black shadow-[0_16px_34px_-18px_rgba(198,244,50,0.65)] transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:bg-[#D4FF4D]"
              >
                <span>View my work</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <a
                href={resumeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={function () { trackEvent({ type: 'resume_download', label: 'Resume download (hero)' }); }}
                className="group inline-flex items-center gap-3 rounded-md border border-white/15 bg-white/[0.02] px-6 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid/50 hover:bg-acid/[0.06] hover:text-acid"
              >
                <span>Download resume</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="text-acid transition-transform duration-300 group-hover:translate-y-0.5">
                  <path d="M12 3v12M7 10l5 5 5-5M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </div>

            <p className="mt-8 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-acid">
              <span aria-hidden="true" className="text-neutral-500">//</span>
              <span className={'h-1.5 w-1.5 rounded-full ' + (status.ping ? 'bg-acid shadow-[0_0_10px_rgba(198,244,50,0.8)]' : 'bg-neutral-500')} />
              {status.label}
              <span className="text-neutral-600">·</span>
              <span className="text-neutral-400">{location}</span>
            </p>
          </div>

          {/* Right: developer profile terminal */}
          <div className="relative mx-auto w-full max-w-[560px] animate-enter lg:ml-auto" style={{ animationDelay: '140ms' }}>
            <div aria-hidden="true" className="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] bg-[radial-gradient(closest-side,rgba(198,244,50,0.12),transparent)] blur-xl" />

            <div aria-hidden="true" className="pointer-events-none absolute -left-7 -top-7 hidden h-24 w-24 text-acid/30 sm:block">
              <svg viewBox="0 0 120 120" fill="none">
                {Array.from({ length: 6 }).map(function (_, row) {
                  return Array.from({ length: 6 }).map(function (__, col) {
                    return <circle key={row + '-' + col} cx={row * 22 + 6} cy={col * 22 + 6} r="1.5" fill="currentColor" />;
                  });
                })}
              </svg>
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-4 h-8 w-8 rounded-br-xl border-b-2 border-r-2 border-acid/40" />
            <div aria-hidden="true" className="pointer-events-none absolute -left-4 -top-4 h-8 w-8 rounded-tl-xl border-l-2 border-t-2 border-acid/40" />

            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0C0D10]/95 shadow-soft backdrop-blur">
              {/* Window chrome */}
              <div className="flex items-center gap-3 border-b border-white/[0.07] bg-white/[0.025] px-4 py-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3A3D45]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2C2F36]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#23262C]" />
                </div>
                <span className="mx-auto truncate font-mono text-[10px] text-neutral-400">{handle}@portfolio ~</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[9px] text-neutral-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-acid shadow-[0_0_8px_rgba(198,244,50,0.7)]" />
                  {settings?.status && settings.status !== 'available' ? settings.status : 'online'}
                </span>
              </div>

              {/* Code editor */}
              <div className="relative overflow-hidden bg-[#0A0B0E] p-4 font-mono text-[10.5px] leading-6 text-neutral-300 sm:p-5 sm:text-[11px]">
                <span aria-hidden="true" className="terminal-scan pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-acid/[0.055] to-transparent" />
                <div className="relative">
                  <CodeLine number="01">
                    <span className="text-acid">const</span> <span className="font-medium text-white">developer</span> = {'{'}
                  </CodeLine>
                  <CodeLine number="02">
                    {'  '}name: <span className="text-white">&quot;{fullName}&quot;</span>,
                  </CodeLine>
                  <CodeLine number="03">
                    {'  '}role: <span className="text-white">&quot;{role}&quot;</span>,
                  </CodeLine>
                  <CodeLine number="04">
                    {'  '}focus: <span className="text-neutral-500">[</span>
                    {focus.map(function (item, index) {
                      return (
                        <span key={item}>
                          <span className="text-acid">&quot;{item}&quot;</span>
                          {index < focus.length - 1 ? ', ' : ''}
                        </span>
                      );
                    })}
                    <span className="text-neutral-500">]</span>,
                  </CodeLine>
                  <CodeLine number="05">
                    {'  '}skills: <span className="text-neutral-500">[</span>
                  </CodeLine>
                  <CodeLine number="06">
                    {'    '}
                    {skillNames.map(function (name, index) {
                      return (
                        <span key={name + '-' + index}>
                          <span className="text-neutral-200">&quot;{name}&quot;</span>
                          {index < skillNames.length - 1 ? ', ' : ''}
                        </span>
                      );
                    })}
                  </CodeLine>
                  <CodeLine number="07">
                    {'  '}<span className="text-neutral-500">]</span>,
                  </CodeLine>
                  <CodeLine number="08">
                    {'  '}projects: <span className="text-acid">{pad2(projectCount)}</span>,
                  </CodeLine>
                  <CodeLine number="09">
                    {'  '}experience: <span className="text-acid">{pad2(experienceCount)}</span>,
                  </CodeLine>
                  <CodeLine number="10">
                    {'  '}skillsCount: <span className="text-acid">{pad2(skillCount)}</span>,
                  </CodeLine>
                  <CodeLine number="11">
                    {'  '}mission: <span className="text-neutral-200">&quot;{mission}&quot;</span>,
                  </CodeLine>
                  <CodeLine number="12">
                    {'  '}available: <span className="text-acid">{settings?.status !== 'offline' ? 'true' : 'false'}</span>,
                  </CodeLine>
                  <CodeLine number="13">
                    {'};'}
                  </CodeLine>
                  <CodeLine number="14">
                    <span className="text-neutral-600">// Building the future, one commit at a time.</span>
                  </CodeLine>
                </div>
              </div>

              {/* Status bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-white/[0.02] px-4 py-3 font-mono text-[10px] sm:px-5">
                <span className="flex items-center gap-2 text-neutral-400">
                  <span className="text-acid">$</span>
                  <span>status --current</span>
                </span>
                <span className="flex items-center gap-2 text-neutral-200">
                  <span className={'h-1.5 w-1.5 rounded-full ' + (status.ping ? 'bg-acid' : 'bg-neutral-500')} />
                  {status.label}
                </span>
              </div>
            </div>

            {topSkills[0] && (
              <div className="absolute -right-4 top-[24%] z-20 hidden animate-float items-center gap-2 rounded-md border border-acid/25 bg-[#0C0D10]/95 px-3 py-2 font-mono text-[10px] text-neutral-200 shadow-card backdrop-blur xl:flex" aria-hidden="true">
                <span className="h-1.5 w-1.5 rounded-full bg-acid" />
                {topSkills[0].name}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
