import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { formatDateTime } from '../lib/format.js';
import { useAdminLive } from './AdminLive.jsx';
import { InboxListSkeleton } from '../components/Skeleton.jsx';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active (not archived)' },
  { value: 'unread', label: 'Unread' },
  { value: 'new', label: 'New' },
  { value: 'read', label: 'Read' },
  { value: 'archived', label: 'Archived' },
  { value: '', label: 'All messages' },
];

const EMAIL_STATUSES = [
  { value: '', label: 'Any email status' },
  { value: 'pending', label: 'Pending' },
  { value: 'sent', label: 'Sent' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'bounced', label: 'Bounced' },
  { value: 'failed', label: 'Failed' },
  { value: 'retrying', label: 'Retrying' },
  { value: 'complained', label: 'Complained' },
];

const EMAIL_BADGE = {
  pending: 'border-warning/40 bg-warning/5 text-warning',
  sent: 'border-teal/40 bg-mint-soft text-teal-deep',
  delivered: 'border-success/40 bg-success/5 text-success',
  bounced: 'border-error/40 bg-error/5 text-error',
  complained: 'border-error/40 bg-error/5 text-error',
  failed: 'border-error/40 bg-error/5 text-error',
  retrying: 'border-warning/40 bg-warning/5 text-warning',
};

const LIMIT = 20;

function EmailBadge({ status }) {
  const value = status || 'pending';
  return (
    <span className={'badge ' + (EMAIL_BADGE[value] || 'border-secondgrey text-lightgrey')}>
      Email: {value}
    </span>
  );
}

function defaultReplySubject(message) {
  if (!message) return '';
  const base = message.subject ? message.subject.replace(/^re:\s*/i, '') : 'your message';
  return 'Re: ' + base;
}

export default function InboxPanel({ onChange }) {
  const live = useAdminLive();
  const tick = live ? live.inboxTick : 0;

  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('active');
  const [emailStatus, setEmailStatus] = useState('');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  const requestRef = useRef(0);
  const selectedRef = useRef(null);
  selectedRef.current = selected;

  // Debounce the search box; changing search or filters starts again from page 1.
  useEffect(function () {
    const timer = window.setTimeout(function () {
      setQuery(queryInput.trim());
    }, 350);
    return function () { window.clearTimeout(timer); };
  }, [queryInput]);

  useEffect(function () {
    setPage(1);
  }, [query, status, emailStatus]);

  const load = useCallback(function () {
    const requestId = ++requestRef.current;
    return api.messages.list({
      q: query || undefined,
      status: status || undefined,
      emailStatus: emailStatus || undefined,
      page: page,
      limit: LIMIT,
    })
      .then(function (data) {
        if (requestId !== requestRef.current) return;
        const next = {
          items: Array.isArray(data && data.items) ? data.items : [],
          total: Number(data && data.total) || 0,
          page: Number(data && data.page) || page,
          pages: Number(data && data.pages) || 1,
          unread: Number(data && data.unread) || 0,
        };
        setResult(next);
        setError('');
        // Keep the open message in sync with the latest server state.
        const current = selectedRef.current;
        if (current) {
          const fresh = next.items.find(function (m) { return m.id === current.id; });
          if (fresh) setSelected(fresh);
        }
      })
      .catch(function (err) {
        if (requestId !== requestRef.current) return;
        setError(err.message);
      })
      .finally(function () {
        if (requestId === requestRef.current) setLoading(false);
      });
  }, [query, status, emailStatus, page]);

  useEffect(function () {
    setLoading(true);
    load();
  }, [load, tick]);

  // If the current page disappears (e.g. after deleting the last row), step back.
  useEffect(function () {
    if (result && result.items.length === 0 && result.page > result.pages) setPage(result.pages);
  }, [result]);

  async function markRead(message, read) {
    const updated = await api.messages.setRead(message.id, read);
    setSelected(function (previous) { return previous && previous.id === message.id ? updated : previous; });
    if (onChange) onChange();
    return updated;
  }

  async function open(message) {
    setSelected(message);
    setReplySubject(defaultReplySubject(message));
    setReplyBody('');
    setActionError('');
    setNotice('');
    if (!message.read) {
      try {
        await markRead(message, true);
      } catch (err) {
        setActionError(err.message);
      }
    }
  }

  async function runAction(name, fn) {
    setBusy(name);
    setActionError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      if (err && err.data && err.data.message && selectedRef.current) {
        // Retry failures return the refreshed message alongside the error so delivery fields update.
        const fresh = err.data.message;
        setSelected(function (previous) { return previous && previous.id === fresh.id ? fresh : previous; });
      }
      setActionError(err.message || 'Something went wrong.');
    } finally {
      setBusy('');
    }
  }

  function toggleArchive(message) {
    const archived = message.status === 'archived';
    runAction('archive', async function () {
      const updated = await api.messages.archive(message.id, !archived);
      setSelected(function (previous) { return previous && previous.id === updated.id ? updated : previous; });
      if (onChange) onChange();
      setNotice(archived ? 'Message moved back to the active inbox.' : 'Message archived.');
      await load();
    });
  }

  function toggleRead(message) {
    runAction('read', async function () {
      await markRead(message, !message.read);
      await load();
    });
  }

  function removeMessage(message) {
    if (!window.confirm('Delete this message permanently? This cannot be undone.')) return;
    runAction('delete', async function () {
      await api.messages.remove(message.id);
      setSelected(null);
      if (onChange) onChange();
      await load();
    });
  }

  function retryDelivery(message) {
    runAction('retry', async function () {
      const data = await api.messages.retry(message.id);
      if (data && data.message) {
        setSelected(function (previous) { return previous && previous.id === data.message.id ? data.message : previous; });
      }
      setNotice('Notification email sent.');
      await load();
    });
  }

  function sendReply(event) {
    event.preventDefault();
    if (!selected) return;
    const body = replyBody.trim();
    if (!body) {
      setActionError('Write a reply first.');
      return;
    }
    runAction('reply', async function () {
      const data = await api.messages.reply(selected.id, { subject: replySubject.trim(), body: body });
      if (data && data.message) {
        setSelected(function (previous) { return previous && previous.id === data.message.id ? data.message : previous; });
        setReplySubject(defaultReplySubject(data.message));
      }
      setReplyBody('');
      setNotice('Reply sent to ' + selected.email + '.');
      await load();
    });
  }

  const items = result ? result.items : [];
  const paged = result ? result.pages > 1 : false;
  const hasFilters = query !== '' || status !== 'active' || emailStatus !== '';
  const selectedArchived = selected && selected.status === 'archived';
  const canRetry = selected && ['failed', 'retrying', 'pending'].indexOf(selected.emailStatus) !== -1;
  const deliverySettled = selected && (selected.emailStatus === 'sent' || selected.emailStatus === 'delivered');

  function clearFilters() {
    setQueryInput('');
    setQuery('');
    setStatus('active');
    setEmailStatus('');
  }

  return (
    <div className="animate-enter space-y-4">
      {/* Filters */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-4 shadow-card backdrop-blur sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <label className="label" htmlFor="inbox-search">Search</label>
          <input
            id="inbox-search"
            type="search"
            className="input-sm"
            placeholder="Name, email, subject or message..."
            value={queryInput}
            onChange={function (e) { setQueryInput(e.target.value); }}
          />
        </div>
        <div>
          <label className="label" htmlFor="inbox-status">Status</label>
          <select id="inbox-status" className="input-sm" value={status} onChange={function (e) { setStatus(e.target.value); }}>
            {STATUS_OPTIONS.map(function (option) {
              return <option key={option.value} value={option.value}>{option.label}</option>;
            })}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="inbox-email-status">Email delivery</label>
          <select id="inbox-email-status" className="input-sm" value={emailStatus} onChange={function (e) { setEmailStatus(e.target.value); }}>
            {EMAIL_STATUSES.map(function (option) {
              return <option key={option.value} value={option.value}>{option.label}</option>;
            })}
          </select>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">{error}</p>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[330px_minmax(0,1fr)]">
        {/* List */}
        <div className="flex min-h-[260px] flex-col overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur">
          <div className="flex items-center justify-between border-b border-secondgrey/70 px-4 py-3.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">
              {result ? result.total + (result.total === 1 ? ' message' : ' messages') : 'Messages'}
            </span>
            {result && result.unread > 0 && (
              <span className="rounded-full border border-teal/20 bg-mint-soft px-2 py-0.5 font-mono text-[10px] text-teal-deep">{result.unread} unread</span>
            )}
          </div>

          <div className="max-h-[42vh] flex-1 overflow-y-auto lg:max-h-[70vh]">
            {loading && items.length === 0 ? (
              <InboxListSkeleton rows={5} />
            ) : items.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm leading-6 text-lightgrey">
                {hasFilters ? (
                  <>
                    No messages match these filters.{' '}
                    <button type="button" onClick={clearFilters} className="text-teal-deep underline underline-offset-2">Clear filters</button>
                  </>
                ) : (
                  'No messages yet. They appear here the moment someone uses the contact form.'
                )}
              </p>
            ) : (
              items.map(function (message) {
                const active = selected && selected.id === message.id;
                return (
                  <button
                    key={message.id}
                    type="button"
                    onClick={function () { open(message); }}
                    className={
                      'relative block w-full border-b border-secondgrey/60 px-4 py-3.5 text-left transition-colors last:border-b-0 ' +
                      (active ? 'bg-mint-soft/70' : 'hover:bg-mint-soft/35')
                    }
                  >
                    {active && <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-teal" />}
                    <div className="flex items-center gap-2">
                      {!message.read && <span className="h-2 w-2 shrink-0 rounded-full bg-teal" aria-label="Unread" />}
                      <span className={'truncate text-sm ' + (message.read ? 'text-lightgrey' : 'font-semibold text-whitish')}>
                        {message.name}
                      </span>
                      <span className="ml-auto shrink-0 font-mono text-[10px] text-lightgrey">{formatDateTime(message.createdAt)}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-lightgrey">{message.subject || message.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className={'badge ' + (EMAIL_BADGE[message.emailStatus] || 'border-secondgrey text-lightgrey')}>
                        {message.emailStatus || 'pending'}
                      </span>
                      {message.status === 'archived' && <span className="badge border-secondgrey text-lightgrey">Archived</span>}
                      {message.replyCount > 0 && <span className="badge border-teal/40 bg-mint-soft/60 text-teal-deep">Replied</span>}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {paged && (
            <div className="flex items-center justify-between gap-2 border-t border-secondgrey/70 px-3 py-3">
              <button type="button" className="btn-secondary btn-xs" disabled={page <= 1} onClick={function () { setPage(page - 1); }}>
                &larr; Prev
              </button>
              <span className="font-mono text-[10px] text-lightgrey">Page {result.page} of {result.pages}</span>
              <button type="button" className="btn-secondary btn-xs" disabled={page >= result.pages} onClick={function () { setPage(page + 1); }}>
                Next &rarr;
              </button>
            </div>
          )}
        </div>

        {/* Detail */}
        <div className="min-w-0 rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-5 shadow-card backdrop-blur sm:p-6">
          {!selected ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-secondgrey/70 bg-surface-0/40 px-6 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-teal/15 bg-mint-soft text-teal-deep">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M3 12l3-7h12l3 7v7H3zM3 12h5l1 3h6l1-3h5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <p className="mt-4 font-display text-lg font-semibold text-whitish">Select a message to read it</p>
              <p className="mt-2 max-w-sm text-sm leading-6 text-lightgrey">Contact form submissions live here. Calendar bookings are under Appointments.</p>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-display text-xl font-semibold tracking-tight text-whitish">{selected.subject || '(No subject)'}</h2>
                  <p className="mt-1.5 break-all font-mono text-xs text-lightgrey">
                    {selected.name} &lt;{selected.email}&gt;
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-lightgrey">{formatDateTime(selected.createdAt)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <EmailBadge status={selected.emailStatus} />
                  {selectedArchived && <span className="badge border-secondgrey text-lightgrey">Archived</span>}
                  <span className={'badge ' + (selected.read ? 'border-secondgrey text-lightgrey' : 'border-teal/40 bg-mint-soft text-teal-deep')}>
                    {selected.read ? 'Read' : 'Unread'}
                  </span>
                </div>
              </div>

              <div className="mt-5 whitespace-pre-wrap break-words rounded-2xl border border-teal/10 bg-mint-soft/45 p-4 text-sm leading-7 text-whitish sm:p-5">
                {selected.message}
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 rounded-xl border border-secondgrey/70 bg-surface-0/40 p-4 font-mono text-[11px] sm:grid-cols-2">
                {selected.pageUrl && (
                  <div><dt className="text-lightgrey">Sent from</dt><dd className="mt-0.5 break-all text-whitish">{selected.pageUrl}</dd></div>
                )}
                <div>
                  <dt className="text-lightgrey">Notification email</dt>
                  <dd className="mt-0.5 text-whitish">
                    {selected.emailStatus || 'pending'}
                    {selected.emailAttempts ? ' · ' + selected.emailAttempts + (selected.emailAttempts === 1 ? ' attempt' : ' attempts') : ''}
                    {selected.emailSentAt ? ' · ' + formatDateTime(selected.emailSentAt) : ''}
                  </dd>
                </div>
                {selected.replyCount > 0 && (
                  <div>
                    <dt className="text-lightgrey">Replies sent</dt>
                    <dd className="mt-0.5 text-whitish">{selected.replyCount}{selected.repliedAt ? ' · last ' + formatDateTime(selected.repliedAt) : ''}</dd>
                  </div>
                )}
              </dl>

              {selected.emailLastError && (
                <p className="mt-3 rounded-xl border border-error/25 bg-error/5 px-3.5 py-2.5 font-mono text-[11px] leading-5 text-error">
                  Last delivery error: {selected.emailLastError}
                </p>
              )}

              {actionError && (
                <p role="alert" className="mt-4 rounded-xl border border-error/25 bg-error/5 px-3.5 py-2.5 font-mono text-xs text-error">{actionError}</p>
              )}
              {notice && (
                <p role="status" className="mt-4 rounded-xl border border-success/25 bg-success/5 px-3.5 py-2.5 font-mono text-xs text-success">{notice}</p>
              )}

              {/* Actions */}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== ''} onClick={function () { toggleRead(selected); }}>
                  {selected.read ? 'Mark unread' : 'Mark read'}
                </button>
                <button type="button" className="btn-secondary btn-xs" disabled={busy !== ''} onClick={function () { toggleArchive(selected); }}>
                  {selectedArchived ? 'Move to inbox' : 'Archive'}
                </button>
                {canRetry && (
                  <button type="button" className="btn-secondary btn-xs" disabled={busy !== ''} onClick={function () { retryDelivery(selected); }}>
                    {busy === 'retry' ? 'Retrying...' : 'Retry notification email'}
                  </button>
                )}
                {deliverySettled && (
                  <span className="self-center font-mono text-[10px] text-lightgrey">Notification email delivered.</span>
                )}
                <button type="button" className="btn-danger btn-xs ml-auto" disabled={busy !== ''} onClick={function () { removeMessage(selected); }}>
                  {busy === 'delete' ? 'Deleting...' : 'Delete'}
                </button>
              </div>

              {/* Reply by email */}
              <form onSubmit={sendReply} className="mt-6 rounded-2xl border border-secondgrey/70 bg-surface-0/40 p-4 sm:p-5">
                <p className="eyebrow">Reply by email</p>
                <p className="mt-2 font-mono text-[10px] leading-5 text-lightgrey">
                  Sent from your verified Resend address to {selected.email}. Replies land in their inbox, not in this list.
                </p>
                <div className="mt-4">
                  <label className="label" htmlFor="reply-subject">Subject</label>
                  <input
                    id="reply-subject"
                    className="input-sm"
                    value={replySubject}
                    maxLength={200}
                    onChange={function (e) { setReplySubject(e.target.value); }}
                  />
                </div>
                <div className="mt-3">
                  <label className="label" htmlFor="reply-body">Message</label>
                  <textarea
                    id="reply-body"
                    className="input-sm min-h-[120px] py-3 leading-6"
                    value={replyBody}
                    maxLength={10000}
                    onChange={function (e) { setReplyBody(e.target.value); }}
                    placeholder={'Hi ' + (selected.name || 'there') + ','}
                  />
                </div>
                <button type="submit" className="btn-primary btn-xs mt-4" disabled={busy !== '' || !replyBody.trim()}>
                  {busy === 'reply' ? 'Sending reply...' : 'Send reply'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
