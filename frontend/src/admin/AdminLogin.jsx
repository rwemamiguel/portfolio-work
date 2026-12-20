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
    <div className="relative flex min-h-screen items-center justify-center bg-slate px-6">
      <Link
        to="/"
        className="absolute left-6 top-6 flex items-center gap-1.5 font-mono text-xs text-lightgrey transition-colors hover:text-whitish"
      >
        &larr; Back to site
      </Link>

      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo showWordmark={false} size={40} />
        </div>
        <form onSubmit={handleSubmit} className="border border-secondgrey bg-white p-8 shadow-card">
          <p className="eyebrow">Admin console</p>
          <h1 className="mt-1 font-display text-xl font-semibold text-whitish">{siteName || 'Portfolio admin'}</h1>
          <p className="mb-6 mt-1 font-mono text-xs text-lightgrey">Enter your password to continue.</p>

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
            <p role="alert" className="mb-4 border border-error/30 bg-error/5 px-3 py-2 font-mono text-xs text-error">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting || !password} className="btn-primary w-full">
            {submitting ? 'Checking...' : 'Sign in'}
          </button>
        </form>
        <p className="mt-4 text-center font-mono text-[10px] leading-5 text-lightgrey">
          Protected by rate limiting, an HTTP-only session cookie and CSRF tokens.
        </p>
      </div>
    </div>
  );
}
