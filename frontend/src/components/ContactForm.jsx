import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
const EMPTY = { name: '', email: '', subject: '', message: '', website: '' };

let turnstilePromise = null;

// Loads Cloudflare's explicit-render script once (only when a site key is configured).
function loadTurnstile() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Turnstile is not available.'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstilePromise) {
    turnstilePromise = new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[data-turnstile]');
      if (existing) {
        existing.addEventListener('load', function () {
          if (window.turnstile) resolve(window.turnstile);
          else reject(new Error('Human verification could not load.'));
        });
        existing.addEventListener('error', function () { reject(new Error('Human verification could not load.')); });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.setAttribute('data-turnstile', 'true');
      script.onload = function () {
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error('Human verification could not load.'));
      };
      script.onerror = function () { reject(new Error('Human verification could not load.')); };
      document.head.appendChild(script);
    }).catch(function (err) {
      turnstilePromise = null; // allow a retry on the next mount
      throw err;
    });
  }
  return turnstilePromise;
}

export default function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [widgetError, setWidgetError] = useState('');
  const widgetRef = useRef(null);
  const widgetIdRef = useRef(null);

  const sent = state === 'sent';

  useEffect(function () {
    // The success screen replaces the form, so the widget is removed and rendered again
    // when the visitor chooses "Send another message".
    if (!TURNSTILE_SITE_KEY || sent) return undefined;
    let cancelled = false;
    loadTurnstile()
      .then(function (turnstile) {
        if (cancelled || !widgetRef.current || widgetIdRef.current !== null) return;
        widgetIdRef.current = turnstile.render(widgetRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'dark',
          callback: function (value) { setToken(value || ''); setWidgetError(''); },
          'expired-callback': function () { setToken(''); },
          'error-callback': function () { setToken(''); setWidgetError('Human verification failed to load. Please refresh the page.'); },
        });
      })
      .catch(function (err) {
        if (!cancelled) setWidgetError(err.message);
      });
    return function () {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch (err) { /* already removed */ }
        widgetIdRef.current = null;
      }
    };
  }, [sent]);

  function update(field, value) {
    setForm(function (previous) { return { ...previous, [field]: value }; });
  }

  function resetVerification() {
    setToken('');
    if (widgetIdRef.current !== null && window.turnstile) {
      try { window.turnstile.reset(widgetIdRef.current); } catch (err) { /* widget not ready */ }
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (state === 'sending') return;
    if (TURNSTILE_SITE_KEY && !token) {
      setError('Please complete the human verification first.');
      setState('error');
      return;
    }
    setState('sending');
    setError('');
    try {
      await api.sendMessage({
        name: form.name,
        email: form.email,
        subject: form.subject,
        message: form.message,
        website: form.website,
        turnstileToken: token || undefined,
        pageUrl: typeof window !== 'undefined' ? window.location.pathname : '',
      });
      setForm(EMPTY);
      setState('sent');
      resetVerification();
    } catch (err) {
      setError(err.message);
      setState('error');
      resetVerification();
    }
  }

  if (state === 'sent') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101114] p-7 shadow-card sm:p-8" role="status">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-acid/[0.12] blur-3xl" />
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-acid text-black">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.3em] text-acid">Message sent</p>
        <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white">Thanks, I got it.</h3>
        <p className="mt-3 text-sm leading-7 text-lightgrey">I will reply to the email address you gave me.</p>
        <button
          type="button"
          onClick={function () { setState('idle'); }}
          className="btn-secondary btn-xs mt-6"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate={false} className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101114] p-6 shadow-card sm:p-8">
      <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-acid/[0.09] blur-3xl" />
      <span className="relative inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.28em] text-acid">
        <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden="true" />
        Send a message
      </span>

      <div className="relative mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="cf-name">Name</label>
          <input
            id="cf-name"
            name="name"
            autoComplete="name"
            className="input"
            value={form.name}
            onChange={function (e) { update('name', e.target.value); }}
            required
            maxLength={100}
          />
        </div>
        <div>
          <label className="label" htmlFor="cf-email">Email</label>
          <input
            id="cf-email"
            name="email"
            type="email"
            autoComplete="email"
            className="input"
            value={form.email}
            onChange={function (e) { update('email', e.target.value); }}
            required
            maxLength={200}
          />
        </div>
      </div>

      <div className="relative mt-4">
        <label className="label" htmlFor="cf-subject">Subject (optional)</label>
        <input
          id="cf-subject"
          name="subject"
          className="input"
          value={form.subject}
          onChange={function (e) { update('subject', e.target.value); }}
          maxLength={200}
        />
      </div>

      <div className="relative mt-4">
        <label className="label" htmlFor="cf-message">Message</label>
        <textarea
          id="cf-message"
          name="message"
          rows={5}
          className="input resize-none"
          value={form.message}
          onChange={function (e) { update('message', e.target.value); }}
          required
          maxLength={5000}
        />
      </div>

      {/* Hidden honeypot: real visitors never see or fill this in */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden' }}>
        <label htmlFor="cf-website">Website</label>
        <input
          id="cf-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={function (e) { update('website', e.target.value); }}
        />
      </div>

      {TURNSTILE_SITE_KEY && (
        <div className="relative mt-5 rounded-xl border border-white/10 bg-[#0B0C0F] p-3">
          <div ref={widgetRef} />
          {widgetError && <p className="mt-2 font-mono text-[10px] text-error" role="alert">{widgetError}</p>}
          {!token && !widgetError && <p className="mt-2 font-mono text-[10px] text-lightgrey">Complete the verification above to enable sending.</p>}
        </div>
      )}

      {state === 'error' && (
        <p className="relative mt-4 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error" role="alert">{error}</p>
      )}

      <button
        type="submit"
        disabled={state === 'sending' || (Boolean(TURNSTILE_SITE_KEY) && !token)}
        className="group relative mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-acid px-6 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-black shadow-[0_16px_34px_-18px_rgba(198,244,50,0.65)] transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:bg-[#D4FF4D] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {state === 'sending' ? 'Sending...' : 'Send message'}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
          <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </form>
  );
}
