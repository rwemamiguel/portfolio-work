import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import BookCallButton from './BookCallButton.jsx';
import { API_URL } from '../api/client.js';
import { trackEvent } from '../lib/track.js';

// Same-page section anchors. Each one is dropped when its section is hidden (empty or
// switched off in Website Settings).
const SECTION_LINKS = [
  { label: 'About', id: 'about' },
  { label: 'Experience', id: 'experience' },
  { label: 'Projects', id: 'projects' },
  { label: 'Skills', id: 'skills' },
  { label: 'Testimonials', id: 'testimonials' },
  { label: 'Blog', id: 'blog' },
  { label: 'Contact', id: 'contact' },
];

function resumeHref(resumeUrl) {
  if (!resumeUrl) return API_URL + '/api/resume';
  if (/^https?:\/\//i.test(resumeUrl)) return resumeUrl;
  return API_URL + (resumeUrl.charAt(0) === '/' ? '' : '/') + resumeUrl;
}

/**
 * Sticky top navigation.
 * - Transparent over the hero; gains a frosted pill surface once the page is scrolled.
 * - Only sections that are actually on the page are listed.
 * - Resume opens the uploaded PDF or the generated one from /api/resume.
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

  const links = SECTION_LINKS.filter(function (link) { return hiddenSections.indexOf(link.id) === -1; });
  const docsHref = resumeHref(resumeUrl);
  const linkHref = function (id) { return onHome ? '#' + id : '/#' + id; };

  function onResumeClick() {
    closeMenu();
    trackEvent({ type: 'resume_download', label: 'Resume download (navigation)' });
  }

  return (
    <header
      className={
        'sticky top-0 z-50 transition-all duration-300 ' +
        (scrolled || menuOpen
          ? 'border-b border-secondgrey/70 bg-white/80 shadow-[0_16px_40px_-28px_rgba(36,50,71,0.35)] backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent')
      }
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-6" aria-label="Primary">
        <Link to="/" onClick={closeMenu} aria-label="Home" className="shrink-0 rounded-xl transition-transform duration-300 hover:scale-[1.02]">
          <Logo />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-3 lg:flex">
          <div className="flex items-center gap-0.5 rounded-full border border-secondgrey/70 bg-white/70 p-1 shadow-[0_10px_28px_-22px_rgba(36,50,71,0.45)] backdrop-blur">
            {links.map(function (link) {
              const isActive = onHome && activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={linkHref(link.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={
                    'rounded-full px-3.5 py-1.5 font-body text-[13px] transition-all duration-200 ' +
                    (isActive
                      ? 'bg-mint-soft font-medium text-teal-deep shadow-[inset_0_0_0_1px_rgba(13,148,136,0.14)]'
                      : 'text-lightgrey hover:bg-white hover:text-whitish')
                  }
                >
                  {link.label}
                </a>
              );
            })}
          </div>
          <a
            href={docsHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onResumeClick}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal/20 bg-white px-3.5 py-2 font-mono text-[11px] font-medium text-teal-deep shadow-[0_10px_24px_-18px_rgba(13,148,136,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:border-teal/50 hover:bg-mint-soft"
          >
            Resume <span aria-hidden="true">&#8599;</span>
          </a>
        </div>

        {/* Right side: CTA + hamburger */}
        <div className="flex items-center gap-2.5">
          <BookCallButton
            calendarUrl={calendarUrl}
            className="hidden items-center justify-center rounded-full bg-gradient-to-r from-teal-deep to-teal px-4 py-2.5 font-body text-xs font-semibold tracking-wide text-white shadow-[0_12px_24px_-14px_rgba(17,94,89,0.9)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-14px_rgba(13,148,136,0.85)] sm:inline-flex"
          >
            Hire me
          </BookCallButton>

          <button
            type="button"
            onClick={function () { setMenuOpen(function (open) { return !open; }); }}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="grid h-10 w-10 place-items-center rounded-xl border border-secondgrey bg-white/90 text-lightgrey shadow-[0_8px_20px_-16px_rgba(36,50,71,0.5)] transition-all duration-200 hover:border-teal/40 hover:text-teal-deep lg:hidden"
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
          'overflow-hidden border-secondgrey/70 bg-white/95 backdrop-blur-xl transition-all duration-300 lg:hidden ' +
          (menuOpen ? 'max-h-[460px] border-t' : 'max-h-0')
        }
      >
        <ul className="flex flex-col gap-1 px-5 py-4 font-body text-sm">
          {links.map(function (link) {
            const isActive = onHome && activeSection === link.id;
            return (
              <li key={link.id}>
                <a
                  href={linkHref(link.id)}
                  onClick={closeMenu}
                  className={
                    'flex items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors ' +
                    (isActive ? 'bg-mint-soft font-medium text-teal-deep' : 'text-lightgrey hover:bg-mint-soft/50 hover:text-whitish')
                  }
                >
                  {link.label}
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />}
                </a>
              </li>
            );
          })}
          <li className="mt-1 border-t border-secondgrey/70 pt-2">
            <a
              href={docsHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onResumeClick}
              className="flex items-center justify-between rounded-xl px-3.5 py-2.5 font-medium text-teal-deep transition-colors hover:bg-mint-soft/50"
            >
              Resume <span aria-hidden="true">&#8599;</span>
            </a>
          </li>
        </ul>
      </div>
    </header>
  );
}
