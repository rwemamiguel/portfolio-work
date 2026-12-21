import { API_URL } from '../api/client.js';
import { trackEvent } from '../lib/track.js';
import StatusBadge, { statusInfo } from './StatusBadge.jsx';

function pad2(value) {
  return String(Number(value) || 0).padStart(2, '0');
}

function resolveAssetUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return API_URL + (value.charAt(0) === '/' ? value : '/' + value);
}

export default function Hero({ settings, projectCount, experienceCount, skills, projectsVisible = true, scrollTargetId }) {
  const topSkills = [...(skills || [])]
    .sort(function (a, b) { return Number(b.proficiency || 0) - Number(a.proficiency || 0); })
    .slice(0, 3);

  const fullName = settings?.fullName || 'Portfolio';
  const role = settings?.title || 'Software Engineer';
  const tagline = settings?.tagline || '';
  const intro = settings?.heroIntro || settings?.engineeringFocus || '';
  const resumeHref = resolveAssetUrl(settings?.resumeUrl) || API_URL + '/api/resume';
  const skillNames = topSkills.map(function (skill) { return skill.name; });
  const status = statusInfo(settings);

  const stats = [
    { value: pad2(projectCount), label: 'Projects' },
    { value: pad2((skills || []).length), label: 'Skills' },
    { value: pad2(experienceCount), label: 'Experience' },
  ];

  function scrollTo(id) {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section id="hero" className="relative isolate flex min-h-[calc(100dvh-64px)] flex-col overflow-hidden bg-slate">
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -right-40 -top-40 h-[540px] w-[540px] rounded-full bg-teal/15 blur-[130px]" />
        <div className="absolute -bottom-48 -left-40 h-[460px] w-[460px] rounded-full bg-mint blur-[120px]" />
        <div className="absolute inset-0 bg-grid-soft opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_78%)]" />
        <div className="absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-teal/10 blur-[100px]" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 sm:px-8 lg:px-10">
        <div className="flex flex-1 items-center py-10 sm:py-12 lg:py-14">
          <div className="grid w-full items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            {/* Left: intro */}
            <div className="max-w-3xl animate-enter">
              <StatusBadge settings={settings} />

              <h1 className="font-display text-[2.65rem] font-semibold leading-[1.03] tracking-[-0.035em] text-whitish sm:text-6xl lg:text-[4.6rem]">
                <span className="block text-[0.62em] font-medium tracking-[-0.02em] text-lightgrey">Hi, I&apos;m</span>
                <span className="relative inline-block text-gradient-teal">
                  {fullName}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-0 h-1.5 w-3/5 rounded-full bg-gradient-to-r from-teal-deep via-teal to-teal/0"
                  />
                </span>
                <span className="text-whitish">.</span>
              </h1>

              {tagline && (
                <p className="mt-6 max-w-2xl text-base leading-8 text-lightgrey sm:text-lg">{tagline}</p>
              )}
              {intro && (
                <p className="mt-3 max-w-xl text-sm leading-7 text-lightgrey/90">{intro}</p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {projectsVisible && (
                  <button
                    type="button"
                    onClick={function () { scrollTo('projects'); }}
                    className="group inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-teal-deep to-teal px-6 py-3.5 font-body text-sm font-semibold tracking-wide text-white shadow-[0_16px_34px_-16px_rgba(17,94,89,0.9)] transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:shadow-glow"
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
                  className="group inline-flex items-center gap-3 rounded-2xl border border-secondgrey bg-white/90 px-6 py-3.5 font-body text-sm font-semibold tracking-wide text-whitish shadow-card backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-teal/50 hover:text-teal-deep hover:shadow-lift"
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
                      className="rounded-2xl border border-secondgrey/70 bg-white/75 px-4 py-4 shadow-[0_12px_30px_-24px_rgba(36,50,71,0.4)] backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-teal/30 hover:bg-white sm:px-5 sm:py-5"
                    >
                      <p className="font-display text-2xl font-semibold tracking-tight text-teal-deep sm:text-3xl">{stat.value}</p>
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-lightgrey">{stat.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: developer terminal visual */}
            <div className="relative mx-auto w-full max-w-lg animate-enter lg:max-w-none" style={{ animationDelay: '140ms' }}>
              <svg aria-hidden="true" className="pointer-events-none absolute -left-8 -top-8 h-32 w-32 text-teal/20" viewBox="0 0 120 120" fill="none">
                {Array.from({ length: 6 }).map(function (_, row) {
                  return Array.from({ length: 6 }).map(function (__, col) {
                    return <circle key={row + '-' + col} cx={row * 22 + 6} cy={col * 22 + 6} r="1.5" fill="currentColor" />;
                  });
                })}
              </svg>

              <div aria-hidden="true" className="pointer-events-none absolute -bottom-12 -right-10 h-40 w-40 rounded-full border border-dashed border-teal/25 animate-spin-slow" />
              <div aria-hidden="true" className="pointer-events-none absolute -left-12 bottom-10 h-28 w-28 rounded-full bg-teal/10 blur-2xl" />

              <div className="absolute -left-3 -top-10 z-20 hidden animate-float-slow sm:block" aria-hidden="true">
                <div className="relative grid h-24 w-24 place-items-center rounded-3xl border border-teal/30 bg-white/95 shadow-soft backdrop-blur">
                  <div className="grid h-14 w-14 place-items-center rounded-2xl bg-mint-soft font-mono text-2xl font-medium text-teal">&lt;/&gt;</div>
                  <span className="absolute -bottom-2 -right-2 grid h-8 w-8 place-items-center rounded-full border border-teal/20 bg-white text-teal shadow-card">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
              </div>

              <div className="relative z-10 overflow-hidden rounded-3xl border border-secondgrey/80 bg-white/95 shadow-soft backdrop-blur">
                <div className="flex items-center border-b border-secondgrey/70 bg-mint-soft/50 px-5 py-3.5">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-teal" />
                    <span className="h-2.5 w-2.5 rounded-full bg-mint" />
                    <span className="h-2.5 w-2.5 rounded-full bg-secondgrey" />
                  </div>
                  <span className="ml-4 font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">portfolio.status</span>
                  <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-teal/15 bg-white/80 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.16em] text-teal-deep">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                    live
                  </span>
                </div>

                <div className="p-5 sm:p-7">
                  <div className="mb-5 font-mono text-[10px] text-lightgrey">
                    <span className="mr-1.5 text-teal">$</span> whoami
                  </div>

                  <div className="mb-6">
                    <p className="font-display text-2xl font-semibold tracking-tight text-whitish sm:text-3xl">{fullName}</p>
                    <p className="mt-2 inline-flex rounded-full bg-mint-soft px-3 py-1 font-mono text-[10px] text-teal-deep">{role}</p>
                  </div>

                  <div className="space-y-4 border-t border-secondgrey/70 pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">Projects</span>
                      <span className="font-display text-base font-semibold text-whitish">{pad2(projectCount)}</span>
                    </div>
                    <div className="flex items-start justify-between gap-5">
                      <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">Stack</span>
                      <span className="text-right font-mono text-[10px] leading-5 text-teal-deep">
                        {skillNames.length ? skillNames.join(' · ') : 'Not listed yet'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">Status</span>
                      <span className="inline-flex items-center gap-2 rounded-full border border-teal/15 bg-mint-soft/60 px-2.5 py-1 font-mono text-[10px] text-teal-deep">
                        <span className={'h-1.5 w-1.5 rounded-full ' + status.dot} />
                        {status.label}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 rounded-xl border border-secondgrey/70 bg-surface-0 px-3.5 py-3 font-mono text-[10px] text-lightgrey">
                    <span className="text-teal">$</span>{' '}
                    <span className="text-whitish">./build_something_great</span>
                    <span className="ml-1 animate-pulse text-teal" aria-hidden="true">_</span>
                  </div>
                </div>
              </div>

              {topSkills[0] && (
                <div className="absolute -right-5 top-[27%] z-20 hidden animate-float items-center gap-2 rounded-full border border-teal/15 bg-white/95 px-3.5 py-2 font-mono text-[10px] text-teal-deep shadow-card backdrop-blur lg:flex" aria-hidden="true">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-mint-soft text-[8px] text-teal">01</span>
                  {topSkills[0].name}
                </div>
              )}
              {topSkills[1] && (
                <div className="absolute -bottom-5 left-10 z-20 hidden animate-float items-center gap-2 rounded-full border border-teal/15 bg-white/95 px-3.5 py-2 font-mono text-[10px] text-teal-deep shadow-card backdrop-blur lg:flex" style={{ animationDelay: '1.2s' }} aria-hidden="true">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-mint-soft text-[8px] text-teal">02</span>
                  {topSkills[1].name}
                </div>
              )}
              {topSkills[2] && (
                <div className="absolute -right-2 -top-7 z-20 hidden animate-float items-center gap-2 rounded-full border border-secondgrey/80 bg-white/95 px-3.5 py-2 font-mono text-[10px] text-lightgrey shadow-card backdrop-blur xl:flex" style={{ animationDelay: '2s' }} aria-hidden="true">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-surface-0 text-[8px] text-teal-deep">03</span>
                  {topSkills[2].name}
                </div>
              )}

              <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-3 z-20 h-8 w-8 rounded-tr-2xl border-r-2 border-t-2 border-teal/30" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-3 -left-3 z-20 h-8 w-8 rounded-bl-2xl border-b-2 border-l-2 border-teal/30" />
            </div>
          </div>
        </div>

        {scrollTargetId && (
          <div className="flex justify-center pb-4 sm:pb-5">
            <button
              type="button"
              onClick={function () { scrollTo(scrollTargetId); }}
              aria-label={'Scroll to ' + scrollTargetId}
              className="group flex flex-col items-center gap-2 rounded-full border border-secondgrey/70 bg-white/70 px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.28em] text-lightgrey shadow-[0_10px_26px_-20px_rgba(36,50,71,0.5)] backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-teal/30 hover:text-teal-deep"
            >
              <span>Scroll to explore</span>
              <span className="animate-bounce-y text-teal transition-colors group-hover:text-teal-deep" aria-hidden="true">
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
