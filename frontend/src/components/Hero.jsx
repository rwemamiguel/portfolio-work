import { useEffect, useState } from 'react';
import { API_URL } from '../api/client.js';
import { resolveMediaUrl, resolveOptimizedMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';
import { normalizeFullName } from '../lib/brand.js';
import { statusInfo } from './StatusBadge.jsx';

function pad2(value) {
  return String(Number(value) || 0).padStart(2, '0');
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
  instagram: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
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
          <stop offset="0%" stopColor="#C6F432" stopOpacity="0.2" />
          <stop offset="62%" stopColor="#C6F432" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#C6F432" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="globe-line" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C6F432" stopOpacity="0.75" />
          <stop offset="55%" stopColor="#C6F432" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#C6F432" stopOpacity="0.06" />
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
      <circle cx="300" cy="300" r="250" stroke="#C6F432" strokeOpacity="0.24" strokeWidth="1" />
    </svg>
  );
}

function LiveTerminal({ handle, fullName, role, focus, projectCount, experienceCount, skillCount, status }) {
  const entries = [
    { cmd: 'whoami', out: fullName },
    { cmd: 'role --current', out: role },
    { cmd: 'focus --list', out: focus.join(' · ') },
    { cmd: 'projects --count', out: pad2(projectCount) + ' projects · ' + pad2(experienceCount) + ' experience' },
    { cmd: 'skills --summary', out: pad2(skillCount) + ' skills loaded' },
    { cmd: 'status --availability', out: status.label },
  ];
  const [index, setIndex] = useState(0);

  useEffect(function () {
    const timer = window.setInterval(function () {
      setIndex(function (current) { return (current + 1) % entries.length; });
    }, 2700);
    return function () { window.clearInterval(timer); };
  }, [entries.length]);

  const active = entries[index];

  return (
    <div className="relative w-full max-w-[340px] overflow-hidden rounded-xl border border-white/10 bg-[#0B0C0F]/92 shadow-soft backdrop-blur sm:max-w-[370px]">
      <span aria-hidden="true" className="terminal-scan pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-acid/[0.07] to-transparent" />
      <div className="relative flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.025] px-3 py-2">
        <span className="flex items-center gap-1" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-[#3A3D45]" />
          <span className="h-2 w-2 rounded-full bg-[#2C2F36]" />
          <span className="h-2 w-2 rounded-full bg-acid/70" />
        </span>
        <span className="ml-1 truncate font-mono text-[9px] text-neutral-500">{handle}@portfolio:~</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-acid">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-acid" aria-hidden="true" />
          live
        </span>
      </div>
      <div className="relative px-3.5 py-3 font-mono text-[10px] leading-5">
        <p className="flex items-center gap-2 text-neutral-400">
          <span className="text-acid">$</span>
          <span className="truncate">{active.cmd}</span>
        </p>
        <p key={index} className="terminal-line-in mt-1 flex min-h-[1.25rem] items-center gap-1.5 text-neutral-100">
          <span className="truncate">{active.out}</span>
          <span aria-hidden="true" className="terminal-cursor inline-block h-3.5 w-1.5 shrink-0 bg-acid" />
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[8.5px] uppercase tracking-[0.12em] text-neutral-500">
          <span className="truncate">{focus[0] || 'Building'}</span>
          <span className="flex shrink-0 items-center gap-1.5 text-neutral-300">
            <span className={'h-1.5 w-1.5 rounded-full ' + (status.ping ? 'bg-acid' : 'bg-neutral-500')} aria-hidden="true" />
            {status.label}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Hero({ settings, projectCount, experienceCount, skills, projectsVisible = true, scrollTargetId }) {
  const topSkills = [...(skills || [])]
    .sort(function (a, b) { return Number(b.proficiency || 0) - Number(a.proficiency || 0); })
    .slice(0, 6);

  const fullName = normalizeFullName(settings?.fullName) || 'Miguel Rwema';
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

  const hasCustomPhoto = Boolean(settings?.photoUrl);
  const photoUrl = resolveOptimizedMediaUrl(settings?.photoUrl, 900) || '/images/profile.jpg';

  const handle = settings?.githubUsername || (settings?.email ? String(settings.email).split('@')[0] : 'miguelrwema');

  const railLinks = [
    settings?.githubUrl && { key: 'github', href: settings.githubUrl, label: 'GitHub', track: 'Hero - GitHub', trackType: 'github_click' },
    settings?.linkedinUrl && { key: 'linkedin', href: settings.linkedinUrl, label: 'LinkedIn', track: 'Hero - LinkedIn', trackType: 'external_click' },
    settings?.twitterUrl && { key: 'twitter', href: settings.twitterUrl, label: 'X / Twitter', track: 'Hero - Twitter', trackType: 'external_click' },
    settings?.instagramUrl && { key: 'instagram', href: settings.instagramUrl, label: 'Instagram', track: 'Hero - Instagram', trackType: 'external_click' },
    settings?.discordUrl && { key: 'discord', href: settings.discordUrl, label: 'Discord', track: 'Hero - Discord', trackType: 'external_click' },
    settings?.email && { key: 'mail', href: 'mailto:' + settings.email, label: 'Email', external: false },
  ].filter(Boolean);

  function scrollTo(id) {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const workTarget = projectsVisible ? 'projects' : (scrollTargetId || 'about');
  const heroIntro = intro && intro !== tagline ? intro : '';

  return (
    <section id="hero" className="relative isolate overflow-hidden bg-[#08090C]">
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(60rem_40rem_at_84%_20%,rgba(198,244,50,0.11),transparent_62%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_65%,#08090C_100%)]" />
        <div className="absolute inset-0 bg-grid-acid opacity-25 [mask-image:radial-gradient(ellipse_at_80%_40%,black_5%,transparent_60%)]" />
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

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid grid-cols-1 items-center gap-8 pb-8 pt-2 sm:gap-10 sm:pb-10 sm:pt-3 lg:min-h-[calc(100dvh-68px)] lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-12 lg:pb-8 lg:pt-1.5 xl:gap-20 xl:pb-10 xl:pt-2">
          {/* Left: intro */}
          <div className="relative max-w-2xl animate-enter lg:pl-1 lg:pr-4 xl:pl-6 xl:pr-8">
            <p className="mb-4 font-mono text-xs text-acid sm:text-[13px]">
              <span className="text-neutral-500">&lt;</span> Hello, I&apos;m <span className="text-neutral-500">/&gt;</span>
            </p>

            <h1 className="font-display text-[2.75rem] font-bold uppercase leading-[0.9] tracking-[-0.035em] text-white sm:text-[4.1rem] lg:text-[4.35rem] xl:text-[5rem]">
              <span className="block">{firstName}</span>
              {restName && (
                <span className="hero-name-last mt-1 block text-acid">
                  {restName}
                </span>
              )}
            </h1>

            <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.24em] text-neutral-200 sm:text-xs">
              {role}
            </p>

            {tagline && (
              <p className="mt-4 max-w-lg text-sm leading-6 text-lightgrey sm:text-[15px] sm:leading-7">{tagline}</p>
            )}
            {heroIntro && (
              <p className="mt-2 max-w-lg text-xs leading-6 text-neutral-500 sm:text-sm">{heroIntro}</p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
              <button
                type="button"
                onClick={function () { scrollTo(workTarget); }}
                className="group inline-flex items-center gap-3 rounded-md bg-acid px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-black shadow-[0_16px_34px_-18px_rgba(198,244,50,0.65)] transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:bg-[#D4FF4D] sm:px-6 sm:py-3.5"
              >
                <span>View My Work</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <a
                href={resumeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={function () { trackEvent({ type: 'resume_download', label: 'Resume download (hero)' }); }}
                className="group inline-flex items-center gap-3 rounded-md border border-white/15 bg-white/[0.02] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid/50 hover:bg-acid/[0.06] hover:text-acid sm:px-6 sm:py-3.5"
              >
                <span>Resume</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="text-acid transition-transform duration-300 group-hover:translate-y-0.5">
                  <path d="M12 3v12M7 10l5 5 5-5M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </div>

            <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-acid">
              <span aria-hidden="true" className="text-neutral-500">//</span>
              <span className={'h-1.5 w-1.5 rounded-full ' + (status.ping ? 'bg-acid shadow-[0_0_10px_rgba(198,244,50,0.8)]' : 'bg-neutral-500')} aria-hidden="true" />
              {status.label}
              <span className="text-neutral-600">·</span>
              <span className="text-neutral-400">{location}</span>
            </p>
          </div>

          {/* Right: portrait blended with the wireframe globe + live terminal */}
          <div className="relative mx-auto w-full max-w-[500px] animate-enter lg:ml-auto lg:mr-0 xl:max-w-[520px]" style={{ animationDelay: '140ms' }}>
            <div className="relative flex min-h-[410px] flex-col items-center justify-center sm:min-h-[500px] lg:min-h-[520px]">
              {/* Globe behind the portrait */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="absolute h-[330px] w-[330px] rounded-full bg-acid/10 blur-[80px] sm:h-[420px] sm:w-[420px]" />
                <div className="h-[410px] w-[410px] opacity-80 sm:h-[520px] sm:w-[520px] lg:h-[540px] lg:w-[540px]">
                  <WireGlobe />
                </div>
              </div>

              {/* Portrait */}
              <div className="relative z-10 mt-2">
                <span aria-hidden="true" className="absolute -inset-3 animate-spin-slow rounded-full border border-dashed border-acid/25" />
                <div className="relative h-[235px] w-[235px] sm:h-[290px] sm:w-[290px] lg:h-[315px] lg:w-[315px]">
                  <img
                    src={photoUrl}
                    alt={'Portrait of ' + fullName}
                    className="h-full w-full rounded-full object-cover object-center shadow-[0_28px_70px_-28px_rgba(198,244,50,0.5)]"
                    style={{
                      WebkitMaskImage: 'radial-gradient(circle at 50% 44%, black 62%, transparent 94%)',
                      maskImage: 'radial-gradient(circle at 50% 44%, black 62%, transparent 94%)',
                    }}
                    onError={function (event) {
                      event.currentTarget.onerror = null;
                      if (!hasCustomPhoto) return;
                      event.currentTarget.src = '/images/profile.jpg';
                    }}
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-t from-[#08090C]/75 via-transparent to-acid/[0.05]" />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgba(198,244,50,0.2)]" />
                </div>
              </div>

              {/* Always-animating terminal with dynamic info */}
              <div className="relative z-20 -mt-7 w-full max-w-[370px] px-2 sm:-mt-8">
                <LiveTerminal
                  handle={handle}
                  fullName={fullName}
                  role={role}
                  focus={focus}
                  projectCount={projectCount}
                  experienceCount={experienceCount}
                  skillCount={skillCount}
                  status={status}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
