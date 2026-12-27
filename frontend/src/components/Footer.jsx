import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { normalizeFullName } from '../lib/brand.js';

function SocialLink({ href, label, trackType, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      data-track={'Footer - ' + label}
      data-track-type={trackType}
      className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.035] text-neutral-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid/60 hover:bg-acid hover:text-black hover:shadow-[0_14px_28px_-14px_rgba(198,244,50,0.65)]"
    >
      {children}
    </a>
  );
}

const FOOTER_LINKS = [
  { label: 'About', id: 'about' },
  { label: 'Projects', id: 'projects' },
  { label: 'Skills', id: 'skills' },
  { label: 'Testimonials', id: 'testimonials' },
  { label: 'Contact', id: 'contact' },
];

export default function Footer({ settings, hiddenSections = [] }) {
  const fullName = normalizeFullName(settings?.fullName) || 'Miguel Rwema';
  const watermarkRef = useRef(null);
  const githubUrl = settings?.githubUrl;
  const linkedinUrl = settings?.linkedinUrl;
  const discordUrl = settings?.discordUrl;
  const twitterUrl = settings?.twitterUrl;
  const instagramUrl = settings?.instagramUrl;
  const email = settings?.email;
  const year = new Date().getFullYear();

  const links = FOOTER_LINKS.filter(function (link) { return hiddenSections.indexOf(link.id) === -1; });
  const hasSocial = Boolean(githubUrl || linkedinUrl || discordUrl || twitterUrl || instagramUrl);

  // Scale the wordmark so its text width always spans the full viewport edge to edge,
  // regardless of the visitor's display width or the name saved in settings.
  useLayoutEffect(function () {
    const el = watermarkRef.current;
    const wrap = el && el.parentElement;
    if (!el || !wrap) return undefined;

    function fitWatermark() {
      const available = wrap.clientWidth;
      if (!available) return;
      const cs = window.getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!(size > 0) || !ctx) return;

      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + size + 'px ' + cs.fontFamily;
      if ('letterSpacing' in ctx && cs.letterSpacing && cs.letterSpacing !== 'normal') {
        ctx.letterSpacing = cs.letterSpacing;
      }
      const metrics = ctx.measureText(el.textContent || '');
      const inkLeft = -metrics.actualBoundingBoxLeft;
      const inkWidth = metrics.actualBoundingBoxRight - inkLeft;
      if (!(inkWidth > 0)) return;

      const scale = available / inkWidth;
      const fittedSize = size * scale;
      const indent = -inkLeft * scale;
      if (el.style.fontSize !== fittedSize + 'px') el.style.fontSize = fittedSize + 'px';
      if (el.style.textAlign !== 'left') el.style.textAlign = 'left';
      if (el.style.textIndent !== indent + 'px') el.style.textIndent = indent + 'px';
    }

    fitWatermark();
    let observer;
    let probe;
    let frame = 0;
    function scheduleFit() {
      if (!frame) frame = window.requestAnimationFrame(function () { frame = 0; fitWatermark(); });
    }
    if (typeof ResizeObserver !== 'undefined') {
      // Observe a width-only probe and defer fitting out of the observer callback to avoid resize loops.
      probe = document.createElement('span');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:1px;visibility:hidden;pointer-events:none;';
      wrap.appendChild(probe);
      observer = new ResizeObserver(scheduleFit);
      observer.observe(probe);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitWatermark).catch(function () {});
    }
    return function () {
      if (observer) observer.disconnect();
      if (probe) probe.remove();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [fullName]);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <footer className="site-footer relative isolate overflow-hidden text-whitish">
      <span className="footer-sheen" aria-hidden="true" />
      <span className="footer-aurora footer-aurora--one" aria-hidden="true" />
      <span className="footer-aurora footer-aurora--two" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-5 pt-8 sm:px-8 sm:pt-9 lg:px-10 lg:pt-10">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)_minmax(0,1fr)] lg:gap-10">
          <div className="min-w-0 sm:col-span-2 lg:col-span-1">
            <Logo size={32} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-lightgrey">
              {settings?.tagline || 'Software engineer building reliable web applications.'}
            </p>
            {email && (
              <a
                href={'mailto:' + email}
                className="group mt-4 inline-flex max-w-full items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] py-1.5 pl-1.5 pr-4 font-mono text-xs text-neutral-300 backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid/40 hover:bg-acid/[0.07] hover:text-acid"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-acid transition-colors duration-300 group-hover:bg-acid group-hover:text-black">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3.5 7 8.5 6 8.5-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="truncate">{email}</span>
              </a>
            )}
          </div>

          <div>
            <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.26em] text-acid">Navigate</p>
            <ul className="space-y-2 text-sm">
              {links.map(function (link) {
                return (
                  <li key={link.id}>
                    <a
                      href={'#' + link.id}
                      className="group inline-block rounded-md py-0.5 text-lightgrey transition-colors duration-300 hover:text-white"
                    >
                      <span className="relative inline-block">
                        {link.label}
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1 left-0 h-px w-0 rounded-full bg-acid transition-all duration-300 ease-smooth group-hover:w-full"
                        />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.26em] text-acid">Elsewhere</p>
            <div className="flex flex-wrap items-center gap-2">
              {githubUrl && (
                <SocialLink href={githubUrl} label="GitHub" trackType="github_click">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.8-1.3-1.8-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.7 1 .7 1.9v2.8c0 .3.2.7.8.6A11.3 11.3 0 0 0 12 .7Z" />
                  </svg>
                </SocialLink>
              )}
              {linkedinUrl && (
                <SocialLink href={linkedinUrl} label="LinkedIn" trackType="external_click">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <line x1="7" y1="10" x2="7" y2="17" strokeLinecap="round" />
                    <circle cx="7" cy="7" r="0.6" fill="currentColor" />
                    <path d="M11 17v-4.5a2 2 0 0 1 4 0V17" strokeLinecap="round" />
                    <line x1="11" y1="10" x2="11" y2="17" strokeLinecap="round" />
                  </svg>
                </SocialLink>
              )}
              {discordUrl && (
                <SocialLink href={discordUrl} label="Discord" trackType="external_click">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M4 7s1.5-3 8-3 8 3 8 3v10s-1.5 3-8 3-8-3-8-3V7z" strokeLinejoin="round" />
                    <path d="M9.5 13.5c.7 0 1.25-.55 1.25-1.25S10.2 11 9.5 11 8.25 11.55 8.25 12.25 8.8 13.5 9.5 13.5zm5 0c.7 0 1.25-.55 1.25-1.25S15.2 11 14.5 11 13.25 11.55 13.25 12.25 13.8 13.5 14.5 13.5z" strokeLinecap="round" />
                  </svg>
                </SocialLink>
              )}
              {twitterUrl && (
                <SocialLink href={twitterUrl} label="X / Twitter" trackType="external_click">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M4 4l7.5 9.5L4.5 20h2.3l6-6.7 4.7 6.7H20l-8-10.2L18.5 4h-2.3l-5.5 6.1L6 4H4z" strokeLinejoin="round" />
                  </svg>
                </SocialLink>
              )}
              {instagramUrl && (
                <SocialLink href={instagramUrl} label="Instagram" trackType="external_click">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
                  </svg>
                </SocialLink>
              )}
              {!hasSocial && (
                <p className="font-mono text-xs text-muted">Add social links from the admin panel.</p>
              )}
            </div>

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              title="Back to top"
              className="group mt-4 inline-flex items-center gap-2 rounded-full border border-acid/30 bg-acid/[0.06] px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-acid backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid hover:bg-acid hover:text-black hover:shadow-[0_14px_28px_-14px_rgba(198,244,50,0.65)]"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
                className="transition-transform duration-300 ease-smooth group-hover:-translate-y-0.5"
              >
                <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Back to top
            </button>
          </div>
        </div>

        <div data-footer-bottom className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] py-4 font-mono text-[10.5px] text-neutral-500">
          <div className="flex flex-wrap items-center gap-3">
            <p>&copy; {year} {fullName}. All rights reserved.</p>
            <Link
              to="/admin"
              aria-label="Admin login"
              title="Admin login"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-neutral-400 backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-acid/40 hover:bg-acid/[0.07] hover:text-acid"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                <circle cx="12" cy="16" r="1" fill="currentColor" stroke="none" />
              </svg>
            </Link>
          </div>
          <p className="hidden font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-600 sm:block">
            Built &amp; maintained by {fullName}
          </p>
        </div>
      </div>

      <div className="pointer-events-none relative w-full select-none overflow-hidden" aria-hidden="true">
        <p ref={watermarkRef} className="footer-watermark">{fullName}</p>
      </div>
    </footer>
  );
}
