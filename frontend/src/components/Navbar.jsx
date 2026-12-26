import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import BookCallButton from './BookCallButton.jsx';
import { API_URL } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';

// Same-page section anchors. Each one is dropped when its section is hidden (empty or
// switched off in Website Settings). The Blog item always routes to the full /blog page
// so writing stays reachable even when there are no published previews yet.
const SECTION_LINKS = [
  { label: 'Home', id: 'hero' },
  { label: 'About', id: 'about' },
  { label: 'Skills', id: 'skills' },
  { label: 'Projects', id: 'projects' },
  { label: 'Experience', id: 'experience' },
  { label: 'Testimonials', id: 'testimonials' },
  { label: 'Contact', id: 'contact' },
];

const NAV_ITEMS = [
  { label: 'Home', id: 'hero' },
  { label: 'About', id: 'about' },
  { label: 'Skills', id: 'skills' },
  { label: 'Projects', id: 'projects' },
  { label: 'Experience', id: 'experience' },
  { label: 'Testimonials', id: 'testimonials' },
  { label: 'Blog', to: '/blog', page: true },
  { label: 'Contact', id: 'contact' },
];

function resumeHref(resumeUrl) {
  return resolveMediaUrl(resumeUrl) || API_URL + '/api/resume';
}

/**
 * Sticky glass top navigation.
 * - Restyled floating header with an active-section highlight (Projects stays lit
 *   for the whole projects viewport).
 * - Only sections that are actually on the page are listed; Blog always links to /blog.
 * - Resume opens the uploaded PDF or the generated one from /api/resume.
 * - Right CTA opens the booking flow when a calendar is configured, or scrolls to Contact.
 * - Mobile: hamburger toggles a drop-down list of the same links.
 */
export default function Navbar({ calendarUrl, resumeUrl, activeSection, hiddenSections = [] }) {
  const { pathname } = useLocation();
  const onHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(function () {
    function onScroll() { setScrolled(window.scrollY > 24); }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return function () { window.removeEventListener('scroll', onScroll); };
  }, []);

  useEffect(function () {
    function onResize() { if (window.innerWidth >= 1024) setMenuOpen(false); }
    window.addEventListener('resize', onResize);
    return function () { window.removeEventListener('resize', onResize); };
  }, []);

  // Escape closes the mobile drawer and returns keyboard focus to the menu button.
  useEffect(function () {
    if (!menuOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        if (menuButtonRef.current) menuButtonRef.current.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return function () { window.removeEventListener('keydown', onKeyDown); };
  }, [menuOpen]);

  function closeMenu() { setMenuOpen(false); }

  const links = NAV_ITEMS.filter(function (link) {
    return link.to || link.id === 'hero' || hiddenSections.indexOf(link.id) === -1;
  });
  const docsHref = resumeHref(resumeUrl);
  const linkHref = function (id) { return onHome ? '#' + id : '/#' + id; };
  const hasCalendar = Boolean(calendarUrl && String(calendarUrl).trim());

  function onResumeClick() {
    closeMenu();
    trackEvent({ type: 'resume_download', label: 'Resume download (navigation)' });
  }

  return (
    <header className="sticky top-0 z-50 px-3 pt-2 sm:px-5 lg:px-8">
      <nav
        className={
          'relative mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-all duration-300 sm:px-4 ' +
          (scrolled || menuOpen
            ? 'border-white/[0.1] bg-[#08090C]/90 shadow-[0_20px_50px_-28px_rgba(0,0,0,0.95)] backdrop-blur-xl'
            : 'border-white/[0.07] bg-[#08090C]/60 backdrop-blur-md')
        }
        aria-label="Primary"
      >
        <Link to="/" onClick={closeMenu} aria-label="Miguel Rwema - home" className="shrink-0 rounded-xl px-1 py-1 transition-transform duration-300 hover:scale-[1.015]">
          <Logo size={32} />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-0.5 lg:flex xl:gap-1">
          {links.map(function (link) {
            if (link.to) {
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeMenu}
                  className="relative rounded-lg border border-transparent px-2.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-300 transition-all duration-200 hover:bg-white/[0.05] hover:text-white xl:px-3"
                >
                  {link.label}
                </Link>
              );
            }
            const isActive = onHome && activeSection === link.id;
            return (
              <a
                key={link.id}
                href={linkHref(link.id)}
                aria-current={isActive ? 'location' : undefined}
                className={
                  'relative rounded-lg px-2.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] transition-all duration-200 xl:px-3 ' +
                  (isActive
                    ? 'border border-acid/30 bg-acid/[0.11] text-acid shadow-[0_0_22px_-12px_rgba(198,244,50,0.75)]'
                    : 'border border-transparent text-neutral-300 hover:bg-white/[0.05] hover:text-white')
                }
              >
                {link.label}
                {isActive && (
                  <span aria-hidden="true" className="absolute left-1/2 top-0 h-1 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-acid shadow-[0_0_10px_rgba(198,244,50,0.7)]" />
                )}
              </a>
            );
          })}
        </div>

        {/* Right side: CTA + hamburger */}
        <div className="flex shrink-0 items-center gap-2">
          {hasCalendar ? (
            <BookCallButton
              calendarUrl={calendarUrl}
              label="Navigation - Let's talk"
              className="hidden items-center gap-2 rounded-xl border border-acid/55 bg-acid/[0.06] px-4 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-acid transition-all duration-200 hover:bg-acid hover:text-black sm:inline-flex"
            >
              Let&apos;s talk <span aria-hidden="true">&#8599;</span>
            </BookCallButton>
          ) : (
            <a
              href={linkHref('contact')}
              className="hidden items-center gap-2 rounded-xl border border-acid/55 bg-acid/[0.06] px-4 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-acid transition-all duration-200 hover:bg-acid hover:text-black sm:inline-flex"
            >
              Let&apos;s talk <span aria-hidden="true">&#8599;</span>
            </a>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={function () { setMenuOpen(function (open) { return !open; }); }}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-neutral-300 transition-all duration-200 hover:border-acid/40 hover:text-acid lg:hidden"
          >
            {menuOpen ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      <div
        id="mobile-menu"
        aria-hidden={!menuOpen}
        className={
          'mx-auto mt-2 max-w-7xl overflow-hidden rounded-2xl border-white/[0.08] bg-[#0A0B0F]/95 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.95)] backdrop-blur-xl transition-all duration-300 lg:hidden ' +
          (menuOpen ? 'visible max-h-[560px] border' : 'invisible max-h-0 border-0')
        }
      >
        <ul className="flex flex-col gap-1 px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em]">
          {links.map(function (link) {
            if (link.to) {
              return (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    onClick={closeMenu}
                    tabIndex={menuOpen ? undefined : -1}
                    className="flex items-center justify-between rounded-xl border border-transparent px-3.5 py-2.5 text-neutral-300 transition-colors hover:bg-white/[0.05] hover:text-white"
                  >
                    {link.label}
                    <span aria-hidden="true" className="text-acid">&#8599;</span>
                  </Link>
                </li>
              );
            }
            const isActive = onHome && activeSection === link.id;
            return (
              <li key={link.id}>
                <a
                  href={linkHref(link.id)}
                  onClick={closeMenu}
                  tabIndex={menuOpen ? undefined : -1}
                  aria-current={isActive ? 'location' : undefined}
                  className={
                    'flex items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors ' +
                    (isActive ? 'border border-acid/25 bg-acid/10 font-medium text-acid' : 'border border-transparent text-neutral-300 hover:bg-white/[0.05] hover:text-white')
                  }
                >
                  {link.label}
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden="true" />}
                </a>
              </li>
            );
          })}
          <li className="mt-1 border-t border-white/[0.07] pt-2">
            <a
              href={docsHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onResumeClick}
              tabIndex={menuOpen ? undefined : -1}
              className="flex items-center justify-between rounded-xl px-3.5 py-2.5 font-medium text-acid transition-colors hover:bg-acid/10"
            >
              Download resume <span aria-hidden="true">&#8599;</span>
            </a>
          </li>
        </ul>
      </div>
    </header>
  );
}
