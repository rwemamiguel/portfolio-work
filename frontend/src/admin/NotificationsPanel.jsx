import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { formatDateTime } from '../lib/format.js';
import { useAdminLive } from './AdminLive.jsx';
import { NotificationsSkeleton } from '../components/Skeleton.jsx';

const TYPES = [
  { value: '', label: 'All types' },
  { value: 'contact_message', label: 'Contact message' },
  { value: 'chat_message', label: 'Chat message' },
  { value: 'appointment_created', label: 'Appointment created' },
  { value: 'appointment_rescheduled', label: 'Appointment rescheduled' },
  { value: 'appointment_cancelled', label: 'Appointment cancelled' },
  { value: 'email_failed', label: 'Email failed' },
  { value: 'email_bounced', label: 'Email bounced' },
  { value: 'security', label: 'Security' },
  { value: 'system', label: 'System' },
];

const TYPE_LABELS = {};
TYPES.forEach(function (type) { if (type.value) TYPE_LABELS[type.value] = type.label; });

const SECTION_KEYS = ['overview', 'projects', 'skills', 'experience', 'posts', 'testimonials', 'inbox', 'appointments', 'chat', 'analytics', 'notifications', 'media', 'resume', 'settings', 'security'];

const TYPE_CLASS = {
  contact_message: 'border-teal/40 bg-mint-soft text-teal-deep',
  chat_message: 'border-teal/40 bg-mint-soft text-teal-deep',
  appointment_created: 'border-success/40 bg-success/5 text-success',
  appointment_rescheduled: 'border-warning/40 bg-warning/5 text-warning',
  appointment_cancelled: 'border-error/40 bg-error/5 text-error',
  email_failed: 'border-error/40 bg-error/5 text-error',
  email_bounced: 'border-error/40 bg-error/5 text-error',
  security: 'border-warning/40 bg-warning/5 text-warning',
  system: 'border-secondgrey bg-surface-0 text-lightgrey',
};

const LIMIT = 20;

export default function NotificationsPanel({ onNavigate }) {
  const live = useAdminLive();
  const tick = live ? live.notificationTick : 0;

  const [statusFilter, setStatusFilter] = useState('all'); // all | unread
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');

  const requestRef = useRef(0);

  useEffect(function () { setPage(1); }, [statusFilter, typeFilter]);

  const load = useCallback(function () {
    const requestId = ++requestRef.current;
    return api.notifications.list({
      status: statusFilter === 'unread' ? 'unread' : undefined,
      type: typeFilter || undefined,
      page: page,
      limit: LIMIT,
    })
      .then(function (data) {
        if (requestId !== requestRef.current) return;
        setResult({
          items: Array.isArray(data && data.items) ? data.items : [],
          total: Number(data && data.total) || 0,
          page: Number(data && data.page) || 1,
          pages: Number(data && data.pages) || 1,
          unread: Number(data && data.unread) || 0,
        });
        setError('');
      })
      .catch(function (err) {
        if (requestId !== requestRef.current) return;
        setError(err.message);
      })
      .finally(function () {
        if (requestId === requestRef.current) setLoading(false);
      });
  }, [statusFilter, typeFilter, page]);

  useEffect(function () {
    setLoading(true);
    load();
  }, [load, tick]);

  // Step back if the current page is emptied by a delete or filter change.
  useEffect(function () {
    if (result && result.items.length === 0 && result.page > result.pages) setPage(result.pages);
  }, [result]);

  async function refreshUnread() {
    try { await live.refreshNotificationsUnread(); } catch (err) { /* badge will correct itself */ }
  }

  async function runAction(name, fn, successText) {
    setBusy(name);
    setActionError('');
    setNotice('');
    try {
      await fn();
      if (successText) setNotice(successText);
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      setActionError(err.message || 'Something went wrong.');
    } finally {
      setBusy('');
    }
  }

  function toggleRead(item) {
    runAction('read-' + item.id, function () { return api.notifications.setRead(item.id, !item.read); });
  }

  function remove(item) {
    if (!window.confirm('Delete this notification? This cannot be undone.')) return;
    runAction('delete-' + item.id, function () { return api.notifications.remove(item.id); }, 'Notification deleted.');
  }

  function readAll() {
    runAction('read-all', function () { return api.notifications.readAll(); }, 'All notifications marked as read.');
  }

  function openSection(item) {
    const target = SECTION_KEYS.indexOf(item.section) !== -1 ? item.section : null;
    if (!target || !onNavigate) return;
    if (!item.read) {
      api.notifications.setRead(item.id, true).then(function () {
        refreshUnread();
        load();
      }).catch(function () {});
    }
    onNavigate(target);
  }

  const items = result ? result.items : [];
  const unread = result ? result.unread : 0;
  const hasFilters = statusFilter !== 'all' || typeFilter !== '';

  return (
    <div className="animate-enter space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-4 shadow-card backdrop-blur">
        <div className="flex gap-1 rounded-full border border-secondgrey/70 bg-surface-0/60 p-1" role="group" aria-label="Filter notifications by read state">
          {[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }].map(function (option) {
            const active = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={function () { setStatusFilter(option.value); }}
                className={'rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-all duration-200 ' + (active ? 'border-acid bg-acid text-black shadow-[0_8px_16px_-12px_rgba(198,244,50,0.45)]' : 'border-transparent bg-transparent text-lightgrey hover:bg-white/[0.06] hover:text-whitish')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <div className="min-w-0 flex-1 sm:min-w-[180px] sm:flex-none">
          <label className="sr-only" htmlFor="notification-type">Notification type</label>
          <select id="notification-type" className="input-sm" value={typeFilter} onChange={function (e) { setTypeFilter(e.target.value); }}>
            {TYPES.map(function (type) { return <option key={type.value} value={type.value}>{type.label}</option>; })}
          </select>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="font-mono text-[10px] text-lightgrey">
            {result ? result.total + (result.total === 1 ? ' notification' : ' notifications') : '...'}{unread > 0 ? ' · ' + unread + ' unread' : ''}
          </span>
          <button type="button" className="btn-secondary btn-xs" disabled={busy !== '' || unread === 0} onClick={readAll}>
            {busy === 'read-all' ? 'Marking...' : 'Mark all read'}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{error}</p>}
      {actionError && <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{actionError}</p>}
      {notice && <p role="status" className="rounded-xl border border-success/25 bg-success/5 px-4 py-3 font-mono text-xs leading-5 text-success">{notice}</p>}

      {loading && items.length === 0 ? (
        <NotificationsSkeleton rows={5} />
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-secondgrey bg-surface-1/85 px-6 py-14 text-center shadow-card">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-teal/15 bg-mint-soft text-teal-deep">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10 21h4" />
            </svg>
          </span>
          <p className="mt-4 font-display text-lg font-semibold text-whitish">No notifications here</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-lightgrey">
            {hasFilters
              ? 'Nothing matches these filters.'
              : 'Alerts about contact messages, chat activity, appointments, email delivery and security appear here.'}
          </p>
          {hasFilters && (
            <button type="button" className="btn-secondary btn-xs mt-4" onClick={function () { setStatusFilter('all'); setTypeFilter(''); }}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur">
          {items.map(function (item) {
            return (
              <div key={item.id} className={'flex flex-wrap items-start gap-3 border-b border-secondgrey/70 px-4 py-4 transition-colors last:border-b-0 sm:px-5 ' + (item.read ? 'bg-surface-1 hover:bg-mint-soft/25' : 'bg-mint-soft/55 hover:bg-mint-soft/70')}>
                <span className={'mt-2 h-2 w-2 shrink-0 rounded-full ' + (item.read ? 'bg-secondgrey' : 'bg-teal shadow-[0_0_0_4px_rgba(198,244,50,0.12)]')} aria-label={item.read ? 'Read' : 'Unread'} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={'badge ' + (TYPE_CLASS[item.type] || 'border-secondgrey bg-surface-0 text-lightgrey')}>
                      {TYPE_LABELS[item.type] || item.type}
                    </span>
                    <p className={'min-w-0 break-words text-sm ' + (item.read ? 'text-lightgrey' : 'font-semibold text-whitish')}>{item.title}</p>
                  </div>
                  {item.body && <p className="mt-1.5 break-words text-sm leading-6 text-lightgrey">{item.body}</p>}
                  <p className="mt-1.5 font-mono text-[10px] text-lightgrey">{formatDateTime(item.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {onNavigate && SECTION_KEYS.indexOf(item.section) !== -1 && (
                    <button type="button" className="btn-secondary btn-xs" onClick={function () { openSection(item); }}>
                      Open {item.section}
                    </button>
                  )}
                  <button type="button" className="btn-secondary btn-xs" disabled={busy !== ''} onClick={function () { toggleRead(item); }}>
                    {item.read ? 'Mark unread' : 'Mark read'}
                  </button>
                  <button type="button" className="btn-danger btn-xs" disabled={busy !== ''} onClick={function () { remove(item); }}>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {result && result.pages > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-secondgrey/80 bg-surface-1/95 px-3 py-2.5 shadow-card backdrop-blur">
          <button type="button" className="btn-secondary btn-xs" disabled={page <= 1} onClick={function () { setPage(page - 1); }}>&larr; Prev</button>
          <span className="font-mono text-[10px] text-lightgrey">Page {result.page} of {result.pages}</span>
          <button type="button" className="btn-secondary btn-xs" disabled={page >= result.pages} onClick={function () { setPage(page + 1); }}>Next &rarr;</button>
        </div>
      )}
    </div>
  );
}
