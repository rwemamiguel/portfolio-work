import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import BookCallButton from './BookCallButton.jsx';
import { API_URL } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';

// Same-page section anchors. Each one is dropped when its section is hidden (empty or
// switched off in Website Settings).
const SECTION_LINKS = [
  { label: 'Home', id: 'hero' },
  { label: 'About', id: 'about' },
  { label: 'Skills', id: 'skills' },
  { label: 'Projects', id: 'projects' },
  { label: 'Experience', id: 'experience' },
  { label: 'Testimonials', id: 'testimonials' },
  { label: 'Blog', id: 'blog' },
  { label: 'Contact', id: 'contact' },
];

function resumeHref(resumeUrl) {
  return resolveMediaUrl(resumeUrl) || API_URL + '/api/resume';
}

/**
 * Sticky top navigation.
 * - Transparent over the hero; gains a dark frosted surface once the page is scrolled.
 * - Only sections that are actually on the page are listed.
 * - Resume opens the uploaded PDF or the generated one from /api/resume.
 * - Right CTA opens the booking flow when a calendar is configured, or scrolls to Contact.
 * - Mobile: hamburger toggles a drop-down list of the same links.
 */
export default function Navbar({ calendarUrl, resumeUrl, activeSection, hiddenSections = [] }) {
  const { pathname } = useLocation();
  const onHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(function () {
    function onScroll() { setScrolled(window.scrollY > 60); }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return function () { window.removeEventListener('scroll', onScroll); };
  }, []);

  useEffect(function () {
    function onResize() { if (window.innerWidth >= 1024) setMenuOpen(false); }
    window.addEventListener('resize', onResize);
    return function () { window.removeEventListener('resize', onResize); };
  }, []);

  function closeMenu() { setMenuOpen(false); }

  const links = SECTION_LINKS.filter(function (link) { return link.id === 'hero' || hiddenSections.indexOf(link.id) === -1; });
  const docsHref = resumeHref(resumeUrl);
  const linkHref = function (id) { return onHome ? '#' + id : '/#' + id; };
  const hasCalendar = Boolean(calendarUrl && String(calendarUrl).trim());

  function onResumeClick() {
    closeMenu();
    trackEvent({ type: 'resume_download', label: 'Resume download (navigation)' });
  }

  return (
    <header
      className={
        'sticky top-0 z-50 transition-all duration-300 ' +
        (scrolled || menuOpen
          ? 'border-b border-white/[0.07] bg-[#08090C]/85 shadow-[0_16px_40px_-28px_rgba(0,0,0,0.95)] backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent')
      }
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-10" aria-label="Primary">
        <Link to="/" onClick={closeMenu} aria-label="Home" className="shrink-0 rounded-lg transition-transform duration-300 hover:scale-[1.02]">
          <Logo size={30} />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-6 xl:gap-8 lg:flex">
          {links.map(function (link) {
            const isActive = onHome && activeSection === link.id;
            return (
              <a
                key={link.id}
                href={linkHref(link.id)}
                aria-current={isActive ? 'location' : undefined}
                className={
                  'relative py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] transition-colors duration-200 ' +
                  (isActive ? 'text-acid' : 'text-neutral-300 hover:text-white')
                }
              >
                {link.label}
                {isActive && (
                  <span aria-hidden="true" className="absolute -bottom-0.5 left-0 h-[2px] w-full rounded-full bg-acid shadow-[0_0_10px_rgba(198,244,50,0.55)]" />
                )}
              </a>
            );
          })}
        </div>

        {/* Right side: CTA + hamburger */}
        <div className="flex items-center gap-2.5">
          {hasCalendar ? (
            <BookCallButton
              calendarUrl={calendarUrl}
              label="Navigation - Let's talk"
              className="hidden items-center gap-2 rounded-md border border-acid/55 bg-transparent px-4 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-acid transition-all duration-200 hover:bg-acid hover:text-black sm:inline-flex"
            >
              Let&apos;s talk <span aria-hidden="true">&#8599;</span>
            </BookCallButton>
          ) : (
            <a
              href={linkHref('contact')}
              className="hidden items-center gap-2 rounded-md border border-acid/55 bg-transparent px-4 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-acid transition-all duration-200 hover:bg-acid hover:text-black sm:inline-flex"
            >
              Let&apos;s talk <span aria-hidden="true">&#8599;</span>
            </a>
          )}

          <button
            type="button"
            onClick={function () { setMenuOpen(function (open) { return !open; }); }}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="grid h-10 w-10 place-items-center rounded-md border border-white/10 bg-white/[0.03] text-neutral-300 transition-all duration-200 hover:border-acid/40 hover:text-acid lg:hidden"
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
        className={
          'overflow-hidden border-white/[0.07] bg-[#0A0B0F]/95 backdrop-blur-xl transition-all duration-300 lg:hidden ' +
          (menuOpen ? 'max-h-[520px] border-t' : 'max-h-0')
        }
      >
        <ul className="flex flex-col gap-1 px-5 py-4 font-mono text-[11px] uppercase tracking-[0.14em]">
          {links.map(function (link) {
            const isActive = onHome && activeSection === link.id;
            return (
              <li key={link.id}>
                <a
                  href={linkHref(link.id)}
                  onClick={closeMenu}
                  className={
                    'flex items-center justify-between rounded-lg px-3.5 py-2.5 transition-colors ' +
                    (isActive ? 'bg-acid/10 font-medium text-acid' : 'text-neutral-300 hover:bg-white/[0.05] hover:text-white')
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
              className="flex items-center justify-between rounded-lg px-3.5 py-2.5 font-medium text-acid transition-colors hover:bg-acid/10"
            >
              Download resume <span aria-hidden="true">&#8599;</span>
            </a>
          </li>
        </ul>
      </div>
    </header>
  );
}
