import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Security & Account: change the admin password and sign out. The server invalidates
// every other admin session and live dashboard socket when the password changes.
export default function SecurityPanel() {
  const { changePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setNotice('');
    if (newPassword.length < 10) {
      setError('The new password must be at least 10 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The new password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Choose a new password that is different from the current one.');
      return;
    }
    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password changed. All other sessions and live dashboard connections were signed out.');
    } catch (err) {
      setError(err.message || 'Could not change the password.');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      navigate('/admin', { replace: true });
    }
  }

  const inputType = showPasswords ? 'text' : 'password';

  return (
    <div className="animate-enter space-y-5">
      <form onSubmit={submit} className="rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-6 shadow-card backdrop-blur">
        <p className="eyebrow">Change password</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-lightgrey">
          Use at least 10 characters. Changing the password keeps this browser signed in with a fresh session token and signs out every other admin session immediately.
        </p>

        <div className="mt-5 grid max-w-xl gap-4">
          <div>
            <label className="label" htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              type={inputType}
              autoComplete="current-password"
              className="input"
              value={currentPassword}
              onChange={function (e) { setCurrentPassword(e.target.value); }}
              required
              maxLength={200}
            />
          </div>
          <div>
            <label className="label" htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type={inputType}
              autoComplete="new-password"
              className="input"
              value={newPassword}
              onChange={function (e) { setNewPassword(e.target.value); }}
              required
              minLength={10}
              maxLength={200}
            />
            <p className="mt-2 font-mono text-[10px] text-lightgrey">{newPassword.length} / 10 characters minimum</p>
          </div>
          <div>
            <label className="label" htmlFor="confirm-password">Confirm new password</label>
            <input
              id="confirm-password"
              type={inputType}
              autoComplete="new-password"
              className="input"
              value={confirmPassword}
              onChange={function (e) { setConfirmPassword(e.target.value); }}
              required
              minLength={10}
              maxLength={200}
            />
          </div>
          <label className="flex w-fit cursor-pointer items-center gap-2.5 rounded-full border border-secondgrey/80 bg-surface-0/50 px-3.5 py-2 text-sm text-lightgrey transition-colors hover:border-teal/30 hover:text-whitish">
            <input type="checkbox" checked={showPasswords} onChange={function (e) { setShowPasswords(e.target.checked); }} className="h-4 w-4 accent-teal" />
            Show passwords
          </label>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border border-success/25 bg-success/5 px-4 py-3 font-mono text-xs leading-5 text-success">{notice}</p>}

        <button type="submit" className="btn-primary mt-5" disabled={saving || !currentPassword || !newPassword || !confirmPassword}>
          {saving ? 'Updating...' : 'Change password'}
        </button>
      </form>

      <div className="rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-6 shadow-card backdrop-blur">
        <p className="eyebrow">How the admin session is protected</p>
        <ul className="mt-4 grid grid-cols-1 gap-2.5 text-sm leading-6 text-lightgrey md:grid-cols-2">
          <li className="flex items-start gap-2.5 rounded-xl border border-secondgrey/70 bg-surface-0/45 px-3.5 py-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" /><span>The login session lives in an HTTP-only cookie that page scripts cannot read.</span></li>
          <li className="flex items-start gap-2.5 rounded-xl border border-secondgrey/70 bg-surface-0/45 px-3.5 py-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" /><span>Every state-changing admin request must include the matching CSRF token.</span></li>
          <li className="flex items-start gap-2.5 rounded-xl border border-secondgrey/70 bg-surface-0/45 px-3.5 py-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" /><span>Login attempts are rate-limited, and passwords are stored as bcrypt hashes.</span></li>
          <li className="flex items-start gap-2.5 rounded-xl border border-secondgrey/70 bg-surface-0/45 px-3.5 py-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" /><span>Realtime dashboard sockets use short-lived server-issued tokens tied to this session.</span></li>
        </ul>
      </div>

      <div className="rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-6 shadow-card backdrop-blur">
        <p className="eyebrow">Sign out</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-lightgrey">Ends this browser&apos;s admin session and returns to the login screen.</p>
        <button type="button" className="btn-secondary mt-4" disabled={signingOut} onClick={signOut}>
          {signingOut ? 'Signing out...' : 'Log out of this browser'}
        </button>
      </div>
    </div>
  );
}
