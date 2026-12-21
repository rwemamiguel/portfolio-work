import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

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
      className="grid h-10 w-10 place-items-center rounded-xl border border-secondgrey/80 bg-white text-lightgrey shadow-[0_8px_20px_-16px_rgba(36,50,71,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:border-teal/40 hover:bg-mint-soft hover:text-teal-deep"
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
  const fullName = settings?.fullName || 'Portfolio';
  const githubUrl = settings?.githubUrl;
  const linkedinUrl = settings?.linkedinUrl;
  const discordUrl = settings?.discordUrl;
  const twitterUrl = settings?.twitterUrl;
  const email = settings?.email;
  const year = new Date().getFullYear();

  const links = FOOTER_LINKS.filter(function (link) { return hiddenSections.indexOf(link.id) === -1; });
  const hasSocial = Boolean(githubUrl || linkedinUrl || discordUrl || twitterUrl);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <footer className="relative border-t border-secondgrey/70 bg-white/60 backdrop-blur">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Logo size={30} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-lightgrey">
            {settings?.tagline || 'Software engineer building reliable web applications.'}
          </p>
          {email && (
            <a
              href={'mailto:' + email}
              className="mt-4 inline-block font-mono text-xs text-teal-deep transition-colors hover:text-teal"
            >
              {email}
            </a>
          )}
        </div>

        <div>
          <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.26em] text-lightgrey">Navigate</p>
          <ul className="space-y-2.5 font-mono text-sm">
            {links.map(function (link) {
              return (
                <li key={link.id}>
                  <a href={'#' + link.id} className="inline-flex rounded-lg px-1.5 py-0.5 text-lightgrey transition-colors hover:bg-mint hover:text-teal-deep">
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.26em] text-lightgrey">Elsewhere</p>
          <div className="flex flex-wrap items-center gap-2.5">
            {githubUrl && (
              <SocialLink href={githubUrl} label="GitHub" trackType="github_click">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </SocialLink>
            )}
            {linkedinUrl && (
              <SocialLink href={linkedinUrl} label="LinkedIn" trackType="external_click">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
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
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M4 7s1.5-3 8-3 8 3 8 3v10s-1.5 3-8 3-8-3-8-3V7z" strokeLinejoin="round" />
                  <path d="M9.5 13.5c.7 0 1.25-.55 1.25-1.25S10.2 11 9.5 11 8.25 11.55 8.25 12.25 8.8 13.5 9.5 13.5zm5 0c.7 0 1.25-.55 1.25-1.25S15.2 11 14.5 11 13.25 11.55 13.25 12.25 13.8 13.5 14.5 13.5z" strokeLinecap="round" />
                </svg>
              </SocialLink>
            )}
            {twitterUrl && (
              <SocialLink href={twitterUrl} label="X / Twitter" trackType="external_click">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M4 4l7.5 9.5L4.5 20h2.3l6-6.7 4.7 6.7H20l-8-10.2L18.5 4h-2.3l-5.5 6.1L6 4H4z" strokeLinejoin="round" />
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
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-secondgrey/80 bg-white px-3.5 py-2 font-mono text-[10px] text-lightgrey transition-all duration-200 hover:-translate-y-0.5 hover:border-teal/40 hover:text-teal-deep"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to top
          </button>
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-secondgrey/70 px-5 py-6 font-mono text-[11px] text-lightgrey sm:px-8">
        <p>&copy; {year} {fullName}. All rights reserved.</p>
        <Link
          to="/admin"
          aria-label="Admin login"
          className="group inline-flex items-center gap-2 rounded-full border border-secondgrey/80 bg-white px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-lightgrey shadow-[0_8px_20px_-16px_rgba(36,50,71,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:border-teal/40 hover:bg-mint hover:text-teal-deep"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" strokeLinecap="round" />
          </svg>
          Admin login
        </Link>
      </div>
    </footer>
  );
}
