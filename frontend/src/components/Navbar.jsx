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
 * - Transparent over the hero; gains a solid surface once the page is scrolled.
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
          ? 'border-b border-secondgrey bg-slate/95 shadow-[0_2px_20px_rgba(36,50,71,0.06)] backdrop-blur-sm'
          : 'bg-transparent')
      }
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4" aria-label="Primary">
        <Link to="/" onClick={closeMenu} aria-label="Home">
          <Logo />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-6 font-mono text-sm lg:flex">
          {links.map(function (link) {
            const isActive = onHome && activeSection === link.id;
            return (
              <a
                key={link.id}
                href={linkHref(link.id)}
                aria-current={isActive ? 'location' : undefined}
                className={
                  'relative pb-0.5 transition-colors ' +
                  (isActive ? 'text-teal-deep' : 'text-lightgrey hover:text-whitish')
                }
              >
                {link.label}
                {isActive && <span className="absolute -bottom-1 left-0 h-px w-full bg-teal" aria-hidden="true" />}
              </a>
            );
          })}
          <a
            href={docsHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onResumeClick}
            className="border border-secondgrey px-3 py-1.5 text-xs text-teal-deep transition-colors hover:border-teal hover:bg-surface-2"
          >
            Resume &#8599;
          </a>
        </div>

        {/* Right side: CTA + hamburger */}
        <div className="flex items-center gap-4">
          <BookCallButton
            calendarUrl={calendarUrl}
            className="hidden bg-teal px-4 py-2 font-mono text-xs text-white transition-colors hover:bg-orange-deep sm:inline-block"
          >
            Hire me
          </BookCallButton>

          <button
            type="button"
            onClick={function () { setMenuOpen(function (open) { return !open; }); }}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="grid h-9 w-9 place-items-center border border-secondgrey bg-white text-lightgrey transition-colors hover:border-teal hover:text-whitish lg:hidden"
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
          'overflow-hidden border-secondgrey bg-slate/95 backdrop-blur-sm transition-all duration-300 lg:hidden ' +
          (menuOpen ? 'max-h-[420px] border-t' : 'max-h-0')
        }
      >
        <ul className="flex flex-col gap-1 px-6 py-4 font-mono text-sm">
          {links.map(function (link) {
            const isActive = onHome && activeSection === link.id;
            return (
              <li key={link.id}>
                <a
                  href={linkHref(link.id)}
                  onClick={closeMenu}
                  className={
                    'flex items-center justify-between border-b border-secondgrey/70 py-2.5 transition-colors ' +
                    (isActive ? 'text-teal-deep' : 'text-lightgrey hover:text-whitish')
                  }
                >
                  {link.label}
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />}
                </a>
              </li>
            );
          })}
          <li>
            <a
              href={docsHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onResumeClick}
              className="flex items-center justify-between py-2.5 text-teal-deep"
            >
              Resume <span aria-hidden="true">&#8599;</span>
            </a>
          </li>
        </ul>
      </div>
    </header>
  );
}
