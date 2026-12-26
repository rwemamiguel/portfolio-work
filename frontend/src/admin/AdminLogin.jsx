import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import Logo from '../components/Logo.jsx';
import useSeo from '../lib/useSeo.js';

// Admin sign-in. The password is checked by the server against its bcrypt hash; on success
// the server sets the HTTP-only session cookie plus the readable CSRF cookie.
export default function AdminLogin() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [siteName, setSiteName] = useState('');
  const { login, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  useSeo({ title: 'Admin sign in', noindex: true });

  // Already signed in (e.g. arrived here from the public site's footer link): go to the dashboard.
  useEffect(function () {
    if (isLoggedIn) navigate('/admin/dashboard', { replace: true });
  }, [isLoggedIn, navigate]);

  useEffect(function () {
    let active = true;
    api.getSettings()
      .then(function (data) { if (active && data && data.fullName) setSiteName(data.fullName); })
      .catch(function () {});
    return function () { active = false; };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login(password);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="admin-ui relative flex min-h-screen items-center justify-center overflow-hidden bg-slate px-5 py-16">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-acid/15 blur-[130px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-white/[0.06] blur-[120px]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-grid-soft opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_72%)]" />

      <Link
        to="/"
        className="btn-secondary btn-xs absolute left-5 top-5 sm:left-8 sm:top-8"
      >
        &larr; Back to site
      </Link>

      <div className="relative w-full max-w-sm animate-enter">
        <div className="mb-7 flex justify-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl border border-acid/15 bg-surface-1 shadow-soft">
            <Logo showWordmark={false} size={38} accentClass="text-[#C6F432]" />
          </span>
        </div>
        <form onSubmit={handleSubmit} className="panel relative overflow-hidden p-8 shadow-soft">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-acid/[0.08] blur-3xl" />
          <div className="relative">
            <p className="eyebrow">Admin console</p>
            <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-whitish">{siteName || 'Portfolio admin'}</h1>
            <p className="mb-6 mt-1.5 font-mono text-xs text-lightgrey">Enter your password to continue.</p>

            <label className="label" htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={function (e) { setPassword(e.target.value); }}
              required
              autoFocus
              autoComplete="current-password"
              maxLength={200}
              placeholder="Password"
              className="input mb-5"
            />

            {error && (
              <p role="alert" className="mb-4 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">
                {error}
              </p>
            )}

            <button type="submit" disabled={submitting || !password} className="btn-primary w-full">
              {submitting ? 'Checking...' : 'Sign in'}
            </button>
          </div>
        </form>
        <p className="mx-auto mt-4 max-w-xs text-center font-mono text-[10px] leading-5 text-lightgrey">
          Protected by rate limiting, an HTTP-only session cookie and CSRF tokens.
        </p>
      </div>
    </div>
  );
}
