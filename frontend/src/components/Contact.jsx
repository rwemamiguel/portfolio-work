import { useEffect, useState } from 'react';
import BookCallButton from './BookCallButton.jsx';
import ContactForm from './ContactForm.jsx';
import { normalizeCalLink } from '../lib/calEmbed.js';

function EmailIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6h16v12H4z" strokeLinejoin="round" />
      <path d="M4 6l8 6 8-6" strokeLinecap="round" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.8-1.3-1.8-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.7 1 .7 1.9v2.8c0 .3.2.7.8.6A11.3 11.3 0 0 0 12 .7Z" />
    </svg>
  );
}

function LinkedinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="7" y1="10" x2="7" y2="17" strokeLinecap="round" />
      <circle cx="7" cy="7" r="0.6" fill="currentColor" />
      <path d="M11 17v-4.5a2 2 0 0 1 4 0V17" strokeLinecap="round" />
      <line x1="11" y1="10" x2="11" y2="17" strokeLinecap="round" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7s1.5-3 8-3 8 3 8 3v10s-1.5 3-8 3-8-3-8-3V7z" strokeLinejoin="round" />
      <path
        d="M9.5 13.5c.7 0 1.25-.55 1.25-1.25S10.2 11 9.5 11 8.25 11.55 8.25 12.25 8.8 13.5 9.5 13.5zm5 0c.7 0 1.25-.55 1.25-1.25S15.2 11 14.5 11 13.25 11.55 13.25 12.25 13.8 13.5 14.5 13.5z"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TwitterIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 4l7.5 9.5L4.5 20h2.3l6-6.7 4.7 6.7H20l-8-10.2L18.5 4h-2.3l-5.5 6.1L6 4H4z" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <line x1="16" y1="3" x2="16" y2="7" />
      <line x1="8" y1="3" x2="8" y2="7" />
      <line x1="4" y1="11" x2="20" y2="11" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="1.5" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const channelClass =
  'group flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-surface-1/90 p-5 text-left shadow-card backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-white/25 hover:shadow-lift sm:p-6';

const iconTileClass =
  'icon-tile border-white/10 bg-white/[0.04] group-hover:border-white/25 group-hover:bg-white group-hover:text-black';

export default function Contact({ settings }) {
  const [copied, setCopied] = useState(false);

  useEffect(function () {
    if (!copied) return undefined;
    const timer = window.setTimeout(function () { setCopied(false); }, 1800);
    return function () { window.clearTimeout(timer); };
  }, [copied]);

  const email = settings?.email || '';
  const githubUrl = settings?.githubUrl || '';
  const linkedinUrl = settings?.linkedinUrl || '';
  const discordUrl = settings?.discordUrl || '';
  const twitterUrl = settings?.twitterUrl || '';
  const calendarUrl = settings?.calendarUrl || '';
  const hasCalendar = Boolean(normalizeCalLink(calendarUrl));
  const canCopy = typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function';

  const socialLinks = [
    githubUrl && { href: githubUrl, icon: <GithubIcon />, label: 'GitHub', trackType: 'github_click' },
    linkedinUrl && { href: linkedinUrl, icon: <LinkedinIcon />, label: 'LinkedIn', trackType: 'external_click' },
    discordUrl && { href: discordUrl, icon: <DiscordIcon />, label: 'Discord', trackType: 'external_click' },
    twitterUrl && { href: twitterUrl, icon: <TwitterIcon />, label: 'X / Twitter', trackType: 'external_click' },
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
    <section id="contact" className="relative overflow-hidden border-t border-white/10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-10 -z-10 h-80 w-80 rounded-full bg-white/[0.05] blur-[110px]" />
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        {/* Header */}
        <div className="mb-12">
          <div className="mb-5 flex items-center gap-3">
            <span className="inline-grid h-7 min-w-7 place-items-center rounded-full border border-white/15 bg-white/[0.05] px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white">
              08
            </span>
            <span className="h-px w-10 bg-gradient-to-r from-white/40 to-transparent" />
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Start a conversation</span>
          </div>

          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">Let&apos;s work together</h2>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{intro}</p>
            </div>

            {socialLinks.length > 0 && (
              <div className="flex items-center gap-2">
                {socialLinks.map(function (link) {
                  return (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={link.label}
                      title={link.label}
                      data-track={'Contact - ' + link.label}
                      data-track-type={link.trackType}
                      className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-surface-1/90 text-lightgrey shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white hover:text-black"
                    >
                      {link.icon}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Contact channels */}
          <div className="space-y-4">
            {email && (
              <div className={channelClass}>
                <a href={'mailto:' + email} className="flex min-w-0 flex-1 items-center gap-4">
                  <span className={iconTileClass}>
                    <EmailIcon />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">Email</span>
                    <span className="mt-1 block truncate font-display text-base font-semibold text-white">{email}</span>
                  </span>
                </a>

                {canCopy && (
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    aria-live="polite"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[10px] text-lightgrey transition-all duration-200 hover:border-white/30 hover:bg-white hover:text-black"
                  >
                    <CopyIcon />
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
            )}

            {hasCalendar && (
              <BookCallButton
                calendarUrl={calendarUrl}
                label="Contact - Schedule a call"
                className={channelClass}
              >
                <span className="flex items-center gap-4">
                  <span className={iconTileClass}>
                    <CalendarIcon />
                  </span>
                  <span>
                    <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">Availability</span>
                    <span className="mt-1 block font-display text-base font-semibold text-white">Schedule a call</span>
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 font-mono text-[10px] text-neutral-200 transition-colors group-hover:border-white/30 group-hover:bg-white group-hover:text-black">
                  Book
                  <ArrowIcon />
                </span>
              </BookCallButton>
            )}

            {socialLinks.map(function (link) {
              return (
                <a
                  key={'contact-' + link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-track={'Contact - ' + link.label}
                  data-track-type={link.trackType}
                  className={channelClass}
                >
                  <span className="flex items-center gap-4">
                    <span className={iconTileClass}>{link.icon}</span>
                    <span>
                      <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">Connect</span>
                      <span className="mt-1 block font-display text-base font-semibold text-white">{link.label}</span>
                    </span>
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-lightgrey transition-all duration-300 group-hover:border-white/30 group-hover:bg-white group-hover:text-black">
                    <ArrowIcon />
                  </span>
                </a>
              );
            })}

            {!email && !hasCalendar && socialLinks.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/15 bg-surface-1/60 p-6 text-sm text-lightgrey">
                Direct contact details are not listed yet. Use the form to send a message.
              </div>
            )}
          </div>

          {/* Message form */}
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
