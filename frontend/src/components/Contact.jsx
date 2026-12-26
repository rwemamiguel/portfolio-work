import { useEffect, useState } from 'react';
import BookCallButton from './BookCallButton.jsx';
import ContactForm from './ContactForm.jsx';
import { normalizeCalLink } from '../lib/calEmbed.js';
import { DEFAULT_SOCIAL_LINKS } from '../lib/brand.js';

function EmailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6h16v12H4z" strokeLinejoin="round" />
      <path d="M4 6l8 6 8-6" strokeLinecap="round" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.8-1.3-1.8-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.7 1 .7 1.9v2.8c0 .3.2.7.8.6A11.3 11.3 0 0 0 12 .7Z" />
    </svg>
  );
}

function LinkedinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="7" y1="10" x2="7" y2="17" strokeLinecap="round" />
      <circle cx="7" cy="7" r="0.6" fill="currentColor" />
      <path d="M11 17v-4.5a2 2 0 0 1 4 0V17" strokeLinecap="round" />
      <line x1="11" y1="10" x2="11" y2="17" strokeLinecap="round" />
    </svg>
  );
}

function TwitterIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 4l7.5 9.5L4.5 20h2.3l6-6.7 4.7 6.7H20l-8-10.2L18.5 4h-2.3l-5.5 6.1L6 4H4z" strokeLinejoin="round" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <line x1="16" y1="3" x2="16" y2="7" />
      <line x1="8" y1="3" x2="8" y2="7" />
      <line x1="4" y1="11" x2="20" y2="11" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="1.5" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M7 17L17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const infoTileClass =
  'flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition-colors duration-200 hover:border-acid/25';

const iconTileClass =
  'grid h-10 w-10 shrink-0 place-items-center rounded-full border border-acid/25 bg-acid/[0.08] text-acid';

const socialClass =
  'group inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 font-mono text-[10px] text-neutral-300 transition-all duration-200 hover:-translate-y-0.5 hover:border-acid/40 hover:bg-acid hover:text-black';

export default function Contact({ settings }) {
  const [copied, setCopied] = useState(false);

  useEffect(function () {
    if (!copied) return undefined;
    const timer = window.setTimeout(function () { setCopied(false); }, 1800);
    return function () { window.clearTimeout(timer); };
  }, [copied]);

  const email = settings?.email || 'rwemamiguel9@gmail.com';
  const location = settings?.location || 'Kigali, Rwanda';
  const githubUrl = settings?.githubUrl || DEFAULT_SOCIAL_LINKS.githubUrl;
  const linkedinUrl = settings?.linkedinUrl || DEFAULT_SOCIAL_LINKS.linkedinUrl;
  const twitterUrl = settings?.twitterUrl || DEFAULT_SOCIAL_LINKS.twitterUrl;
  const instagramUrl = settings?.instagramUrl || DEFAULT_SOCIAL_LINKS.instagramUrl;
  const calendarUrl = settings?.calendarUrl || '';
  const hasCalendar = Boolean(normalizeCalLink(calendarUrl));
  const canCopy = typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function';

  const socialLinks = [
    githubUrl && { href: githubUrl, icon: <GithubIcon />, label: 'GitHub', trackType: 'github_click' },
    linkedinUrl && { href: linkedinUrl, icon: <LinkedinIcon />, label: 'LinkedIn', trackType: 'external_click' },
    twitterUrl && { href: twitterUrl, icon: <TwitterIcon />, label: 'X', trackType: 'external_click' },
    instagramUrl && { href: instagramUrl, icon: <InstagramIcon />, label: 'Instagram', trackType: 'external_click' },
  ].filter(Boolean);

  async function handleCopyEmail() {
    if (!canCopy || !email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch (err) {
      setCopied(false);
    }
  }

  const intro = settings?.contactIntro || 'Have a project, opportunity, or technical problem worth discussing? Send a message below.';

  return (
    <section id="contact" className="relative overflow-hidden border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-10 -z-10 h-80 w-80 rounded-full bg-acid/[0.07] blur-[120px]" />
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
          {/* Left: intro + unified contact details box */}
          <div className="animate-enter">
            <p className="mb-6 flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
              <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
              Contact
            </p>

            <h2 className="reveal font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Let&apos;s work <span className="text-acid">together</span>
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-lightgrey sm:text-[15px]">{intro}</p>

            <div className="mt-9 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101114] shadow-card">
              <div className="relative p-5 sm:p-6">
                <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-acid/[0.08] blur-3xl" />
                <p className="relative font-mono text-[9px] uppercase tracking-[0.24em] text-acid">Contact details</p>

                <div className="relative mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className={infoTileClass}>
                    <span className={iconTileClass}><EmailIcon /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-neutral-500">Email</span>
                      <a href={'mailto:' + email} className="mt-0.5 block truncate font-display text-sm font-semibold text-white transition-colors hover:text-acid">
                        {email}
                      </a>
                    </span>
                    {canCopy && (
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        aria-label={copied ? 'Email copied' : 'Copy email address'}
                        title={copied ? 'Copied' : 'Copy email'}
                        aria-live="polite"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.03] text-lightgrey transition-all duration-200 hover:border-acid/40 hover:text-acid"
                      >
                        {copied ? <span className="font-mono text-[9px] text-acid">OK</span> : <CopyIcon />}
                      </button>
                    )}
                  </div>

                  <div className={infoTileClass}>
                    <span className={iconTileClass}><LocationIcon /></span>
                    <span className="min-w-0">
                      <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-neutral-500">Location</span>
                      <span className="mt-0.5 block truncate font-display text-sm font-semibold text-white">{location}</span>
                    </span>
                  </div>
                </div>

                {hasCalendar && (
                  <BookCallButton
                    calendarUrl={calendarUrl}
                    label="Contact - Schedule a call"
                    className="relative mt-3 flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 text-left transition-all duration-200 hover:border-acid/35 hover:bg-[#12140F]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className={iconTileClass}><CalendarIcon /></span>
                      <span>
                        <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-neutral-500">Availability</span>
                        <span className="mt-0.5 block font-display text-sm font-semibold text-white">Schedule a call</span>
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-2 rounded-md border border-acid/30 bg-acid/[0.06] px-3 py-1.5 font-mono text-[10px] text-acid">
                      Book
                      <ArrowIcon />
                    </span>
                  </BookCallButton>
                )}
              </div>

              <div className="border-t border-white/[0.07] bg-black/20 p-5 sm:p-6">
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-neutral-500">Social links</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {socialLinks.map(function (link) {
                    return (
                      <a
                        key={'contact-' + link.label}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-track={'Contact - ' + link.label}
                        data-track-type={link.trackType}
                        className={socialClass}
                      >
                        {link.icon}
                        <span>{link.label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: message form */}
          <div className="animate-enter" style={{ animationDelay: '120ms' }}>
            <ContactForm />
          </div>
        </div>
      </div>
    </section>
  );
}
