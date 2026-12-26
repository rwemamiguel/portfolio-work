import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { useAdminLive } from './AdminLive.jsx';
import { formatShortDateTime } from '../lib/format.js';
import { ConversationsSkeleton } from '../components/Skeleton.jsx';

const STATUS_FILTERS = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Archived' },
  { value: 'all', label: 'All' },
];

const PAGE_SIZE = 25;

const ERROR_TEXT = {
  offline: 'You are offline. Reconnect before replying.',
  'slow-down': 'Slow down a little, then try again.',
  limit: 'This conversation is full.',
  closed: 'This conversation was archived.',
  empty: 'Write a message first.',
  'no-session': 'This conversation no longer exists.',
  timeout: 'The reply timed out. Check the conversation before trying again.',
  server: 'Message was not sent. Please try again.',
};

function clock(value) {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatPanel() {
  const {
    sessions,
    chatsLoading,
    accepting,
    setAccepting,
    connected,
    chatOnline,
    reply,
    markChatRead,
    markChatUnread,
    setChatStatus,
    removeChat,
    focusSession,
    setFocusSession,
    chatTick,
    unreadChats,
  } = useAdminLive();

  const [statusFilter, setStatusFilter] = useState('open');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [serverItems, setServerItems] = useState([]);
  const [serverMeta, setServerMeta] = useState({ total: 0, page: 1, pages: 1, loading: true, error: '' });
  const [liveRefresh, setLiveRefresh] = useState(0);

  const [selectedId, setSelectedId] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [sending, setSending] = useState(false);
  const [working, setWorking] = useState('');
  const listRef = useRef(null);
  const knownSelectedRef = useRef(false); // true once the selected id has been seen in a result
  const serverRequestRef = useRef(0);

  // Server-side search is debounced so typing does not fire a request per keystroke.
  useEffect(function () {
    const timer = window.setTimeout(function () {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return function () { window.clearTimeout(timer); };
  }, [search]);

  // Live socket traffic refreshes the current page quietly. Debounced so a burst of
  // messages results in one list request rather than many.
  useEffect(function () {
    if (!chatTick) return undefined;
    const timer = window.setTimeout(function () { setLiveRefresh(function (n) { return n + 1; }); }, 450);
    return function () { window.clearTimeout(timer); };
  }, [chatTick]);

  // The list endpoint supports status, search, and pagination across every conversation,
  // not only the most recent 100 that the global live store keeps in memory.
  useEffect(function () {
    const requestId = ++serverRequestRef.current;
    setServerMeta(function (previous) { return { ...previous, loading: true, error: '' }; });
    const params = { status: statusFilter, page: page, limit: PAGE_SIZE };
    if (debouncedSearch) params.q = debouncedSearch;
    api.chats.list(params)
      .then(function (data) {
        if (requestId !== serverRequestRef.current) return;
        const pages = Math.max(1, Number(data && data.pages) || 1);
        const returnedPage = Number(data && data.page) || page;
        if (returnedPage > pages) {
          setPage(pages);
          return;
        }
        setServerItems(Array.isArray(data && data.items) ? data.items : []);
        setServerMeta({
          total: Number(data && data.total) || 0,
          page: returnedPage,
          pages: pages,
          loading: false,
          error: '',
        });
      })
      .catch(function (err) {
        if (requestId !== serverRequestRef.current) return;
        setServerMeta(function (previous) {
          return { ...previous, loading: false, error: err.message || 'Could not load conversations.' };
        });
      });
  }, [statusFilter, debouncedSearch, page, liveRefresh]);

  // Arriving from a toast: open that conversation wherever it is in the filters.
  useEffect(function () {
    if (!focusSession) return;
    knownSelectedRef.current = false;
    setSelectedId(focusSession);
    setStatusFilter('all');
    setSearch('');
    setDebouncedSearch('');
    setPage(1);
    setError('');
    setActionError('');
    setFocusSession(null);
  }, [focusSession, setFocusSession]);

  // Merge realtime updates from the global store into the server page. If the live copy is
  // newer (e.g. an incoming message or status change), it wins.
  const visible = useMemo(function () {
    const liveById = {};
    sessions.forEach(function (session) { liveById[session.id] = session; });
    const merged = serverItems.map(function (item) {
      const live = liveById[item.id];
      if (!live) return item;
      const liveTime = new Date(live.lastMessageAt || 0).getTime();
      const itemTime = new Date(item.lastMessageAt || 0).getTime();
      if (liveTime > itemTime) return live;
      if (liveTime === itemTime) {
        const liveCount = (live.messages || []).length;
        const itemCount = (item.messages || []).length;
        if (
          liveCount > itemCount ||
          live.unreadByAdmin !== item.unreadByAdmin ||
          live.status !== item.status
        ) {
          return { ...item, ...live };
        }
      }
      return item;
    });
    return merged.sort(function (a, b) { return new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0); });
  }, [serverItems, sessions]);

  const selected =
    visible.find(function (s) { return s.id === selectedId; }) ||
    sessions.find(function (s) { return s.id === selectedId; }) ||
    null;
  const selectedClosed = Boolean(selected && selected.status === 'closed');
  const messageCount = selected ? (selected.messages || []).length : 0;

  // Reading a conversation marks it read when it is opened or when a new message arrives in it.
  // The signature guard keeps an explicit "Mark unread" click from being undone instantly.
  const lastMessage = messageCount ? selected.messages[messageCount - 1] : null;
  const readSignature = selected
    ? selected.id + ':' + messageCount + ':' + (lastMessage ? lastMessage.from + ':' + lastMessage.at : '')
    : '';
  const readSignatureRef = useRef('');
  useEffect(function () {
    if (!selected || readSignatureRef.current === readSignature) return;
    readSignatureRef.current = readSignature;
    if (selected.unreadByAdmin) markChatRead(selected.id);
  }, [readSignature, selected, markChatRead]);

  // Keep the newest message in view.
  useEffect(function () {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messageCount, selectedId]);

  // If the open conversation was deleted (here or in another tab), clear the selection.
  // A conversation opened from a toast is allowed to arrive with a background reload first.
  useEffect(function () {
    if (!selectedId) {
      knownSelectedRef.current = false;
      return;
    }
    if (
      visible.some(function (s) { return s.id === selectedId; }) ||
      sessions.some(function (s) { return s.id === selectedId; })
    ) {
      knownSelectedRef.current = true;
      return;
    }
    if (knownSelectedRef.current && !serverMeta.loading && !chatsLoading) {
      knownSelectedRef.current = false;
      setSelectedId(null);
    }
  }, [visible, sessions, selectedId, serverMeta.loading, chatsLoading]);

  function refreshList() {
    setLiveRefresh(function (n) { return n + 1; });
  }

  function changeFilter(value) {
    setStatusFilter(value);
    setPage(1);
  }

  function select(session) {
    knownSelectedRef.current = true;
    setSelectedId(session.id);
    setText('');
    setError('');
    setActionError('');
  }

  async function send(event) {
    event.preventDefault();
    const value = text.trim();
    if (!value || !selected || selectedClosed || sending) return;
    setSending(true);
    setError('');
    try {
      const result = await reply(selected.id, value);
      if (result && result.ok) {
        setText('');
      } else {
        setError(ERROR_TEXT[result && result.error] || ERROR_TEXT.server);
      }
    } finally {
      setSending(false);
    }
  }

  function changeStatus(next) {
    if (!selected) return;
    setWorking('status');
    setActionError('');
    setChatStatus(selected.id, next)
      .then(function (updated) {
        if (!updated) return;
        // A closed conversation is read; reopening puts it back in the open queue.
        setError('');
        setServerItems(function (previous) {
          return previous.map(function (item) { return item.id === updated.id ? updated : item; });
        });
        refreshList();
      })
      .catch(function (err) { setActionError(err.message); })
      .finally(function () { setWorking(''); });
  }

  async function markUnread() {
    if (!selected) return;
    setWorking('unread');
    setActionError('');
    // Keep the read-signature guard in sync so this unread flag is not immediately cleared again.
    readSignatureRef.current = readSignature;
    try {
      const updated = await markChatUnread(selected.id);
      if (updated && updated.id) {
        setServerItems(function (previous) {
          return previous.map(function (item) { return item.id === updated.id ? { ...item, ...updated } : item; });
        });
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setWorking('');
    }
  }

  function remove() {
    if (!selected) return;
    if (!window.confirm('Delete this conversation permanently?')) return;
    const id = selected.id;
    setWorking('delete');
    setActionError('');
    removeChat(id)
      .then(function () {
        knownSelectedRef.current = false;
        setSelectedId(null);
        setServerItems(function (previous) { return previous.filter(function (item) { return item.id !== id; }); });
        refreshList();
      })
      .catch(function (err) { setActionError(err.message); })
      .finally(function () { setWorking(''); });
  }

  const onlineNow = accepting && connected;
  const totalUnread = Number(unreadChats) || 0;
  const hasFilters = Boolean(debouncedSearch) || statusFilter !== 'all';
  const initialLoading = serverMeta.loading && serverItems.length === 0 && !serverMeta.error;

  return (
    <div className="animate-enter space-y-4">
      {/* Availability bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-secondgrey/80 bg-surface-1/95 px-4 py-3.5 shadow-card backdrop-blur sm:px-5">
        <div className="flex items-center gap-3">
          <span className={'relative h-2.5 w-2.5 shrink-0 rounded-full ' + (onlineNow ? 'bg-acid' : 'bg-muted')}>
            {onlineNow && <span className="absolute inset-0 animate-ping rounded-full bg-acid opacity-50" />}
          </span>
          <div>
            <p className="text-sm font-medium text-whitish">
              {accepting ? 'Accepting live chats' : 'Chat is switched off'}
              {connected ? '' : ' \u00b7 reconnecting'}
            </p>
            <p className="mt-0.5 font-mono text-[10px] leading-5 text-lightgrey">
              {chatOnline
                ? 'Visitors can start a chat right now. Live chat is available only while a dashboard tab stays open.'
                : 'No dashboard tab is accepting chats, so the public chat button tells visitors you are offline.'}
              {totalUnread > 0 ? ' \u00b7 ' + totalUnread + ' unread' : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={function () { setAccepting(!accepting); }}
          className={accepting ? 'btn-secondary' : 'btn-primary'}
        >
          {accepting ? 'Go offline for chat' : 'Accept chats'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex gap-1 rounded-full border border-secondgrey/80 bg-surface-1 p-1 shadow-card" role="group" aria-label="Filter conversations">
          {STATUS_FILTERS.map(function (option) {
            const active = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={function () { changeFilter(option.value); }}
                className={'rounded-full px-3.5 py-1.5 font-mono text-[11px] transition-all duration-200 ' + (active ? 'bg-acid text-black shadow-[0_8px_16px_-12px_rgba(198,244,50,0.45)]' : 'text-lightgrey hover:bg-white/[0.06] hover:text-whitish')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <input
          type="search"
          aria-label="Search conversations"
          placeholder="Search all conversations by visitor name or message text..."
          value={search}
          onChange={function (e) { setSearch(e.target.value); }}
          className="input-sm"
        />
      </div>

      {serverMeta.error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">
          <span>{serverMeta.error}</span>
          <button type="button" className="btn-secondary btn-xs" onClick={refreshList}>Retry</button>
        </div>
      )}

      {initialLoading ? (
        <ConversationsSkeleton />
      ) : visible.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-secondgrey bg-surface-1/80 px-6 py-14 text-center text-sm leading-6 text-lightgrey">
          {serverMeta.error
            ? 'Conversations could not be loaded. Use Retry above.'
            : debouncedSearch
              ? 'No conversations match this search.'
              : statusFilter === 'all'
                ? 'No conversations yet. They appear here the moment a visitor writes in the chat widget.'
                : statusFilter === 'closed'
                  ? 'No archived conversations yet.'
                  : 'No open conversations right now. Check Archived or All to see older chats.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="flex max-h-[38vh] flex-col overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur lg:max-h-[65vh]">
            <div className="min-h-0 flex-1 overflow-y-auto">
              {visible.map(function (session) {
                const last = (session.messages || [])[(session.messages || []).length - 1];
                const active = session.id === selectedId;
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={function () { select(session); }}
                    className={
                      'relative block w-full border-b border-secondgrey/60 px-4 py-3.5 text-left transition-colors last:border-b-0 ' +
                      (active ? 'bg-acid/[0.08]' : 'hover:bg-white/[0.04]')
                    }
                  >
                    {active && <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-acid" />}
                    <div className="flex items-center gap-2">
                      {session.unreadByAdmin && session.status !== 'closed' && <span className="h-2 w-2 shrink-0 rounded-full bg-acid" aria-label="Unread" />}
                      <span className={'truncate text-sm ' + (session.unreadByAdmin ? 'font-semibold text-whitish' : 'text-whitish')}>{session.name || 'Visitor'}</span>
                      <span className="ml-auto shrink-0 font-mono text-[10px] text-lightgrey">{formatShortDateTime(session.lastMessageAt)}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-lightgrey">{last ? last.text : 'No messages yet'}</p>
                    {session.status === 'closed' && <span className="badge mt-2 border-secondgrey text-lightgrey">Archived</span>}
                  </button>
                );
              })}
            </div>
            {serverMeta.pages > 1 && (
              <div className="flex items-center justify-between gap-2 border-t border-secondgrey/70 bg-surface-1 px-3 py-2">
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  disabled={page <= 1 || serverMeta.loading}
                  onClick={function () { setPage(function (p) { return Math.max(1, p - 1); }); }}
                >
                  &larr; Prev
                </button>
                <span className="font-mono text-[9px] text-lightgrey" aria-live="polite">
                  {serverMeta.page}/{serverMeta.pages} &middot; {serverMeta.total}
                </span>
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  disabled={page >= serverMeta.pages || serverMeta.loading}
                  onClick={function () { setPage(function (p) { return Math.min(serverMeta.pages, p + 1); }); }}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </div>

          <div className="flex h-[60vh] min-h-[380px] flex-col overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur lg:h-[65vh] lg:min-h-[420px]">
            {!selected ? (
              <div className="m-auto max-w-xs px-6 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-acid/20 bg-acid/[0.08] text-acid">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
                  </svg>
                </span>
                <p className="mt-4 font-display text-lg font-semibold text-whitish">Select a conversation</p>
                <p className="mt-2 text-sm leading-6 text-lightgrey">
                  {hasFilters
                    ? 'Pick a result on the left, or adjust the filters and search to find an older chat.'
                    : 'Replies you send here appear in the visitor\u2019s chat widget in real time.'}
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-secondgrey/70 bg-gradient-to-r from-acid/[0.06] to-surface-1 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-whitish">
                      {selected.name || 'Visitor'}
                      <span className={'badge ml-2 ' + (selectedClosed ? 'border-secondgrey text-lightgrey' : 'border-acid/40 bg-acid/[0.08] text-acid')}>
                        {selectedClosed ? 'Archived' : 'Open'}
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-lightgrey">
                      Started {formatShortDateTime(selected.createdAt)} &middot; last activity {formatShortDateTime(selected.lastMessageAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!selectedClosed && (
                      <button type="button" className="btn-secondary btn-xs" disabled={working !== ''} onClick={markUnread}>Mark unread</button>
                    )}
                    {selectedClosed ? (
                      <button type="button" className="btn-secondary btn-xs" disabled={working !== ''} onClick={function () { changeStatus('open'); }}>
                        {working === 'status' ? 'Reopening...' : 'Reopen'}
                      </button>
                    ) : (
                      <button type="button" className="btn-secondary btn-xs" disabled={working !== ''} onClick={function () { changeStatus('closed'); }}>
                        {working === 'status' ? 'Archiving...' : 'Archive'}
                      </button>
                    )}
                    <button type="button" className="btn-danger btn-xs" disabled={working !== ''} onClick={remove}>
                      {working === 'delete' ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>

                {actionError && <p role="alert" className="border-b border-error/20 bg-error/5 px-4 py-2.5 font-mono text-[11px] text-error">{actionError}</p>}

                <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-0/35 px-4 py-4">
                  {(selected.messages || []).length === 0 && (
                    <p className="rounded-2xl border border-dashed border-secondgrey/70 bg-surface-1/60 px-4 py-3 text-center font-mono text-[11px] text-lightgrey">This conversation has no messages yet.</p>
                  )}
                  {(selected.messages || []).map(function (message, index) {
                    const mine = message.from === 'admin';
                    return (
                      <div key={index} className={mine ? 'flex justify-end' : 'flex justify-start'}>
                        <div className="max-w-[80%]">
                          <p
                            className={
                              'whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-6 text-whitish shadow-[0_8px_20px_-18px_rgba(0,0,0,0.35)] ' +
                              (mine ? 'rounded-2xl rounded-br-md border border-acid/25 bg-acid/[0.1]' : 'rounded-2xl rounded-bl-md border border-secondgrey/80 bg-surface-1')
                            }
                          >
                            {message.text}
                          </p>
                          <p className={'mt-1 font-mono text-[9px] text-lightgrey ' + (mine ? 'text-right' : '')}>{clock(message.at)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {selectedClosed && (
                  <p className="border-t border-secondgrey/70 bg-surface-0/70 px-4 py-2.5 font-mono text-[10px] leading-5 text-lightgrey">
                    This conversation is archived. The visitor sees it as closed and cannot send new messages. Reopen it to continue the chat.
                  </p>
                )}
                {!selectedClosed && !connected && (
                  <p className="border-t border-warning/20 bg-warning/5 px-4 py-2.5 font-mono text-[10px] leading-5 text-warning">
                    Reconnecting to the live server... replies are disabled until the connection returns.
                  </p>
                )}
                {error && <p role="alert" className="border-t border-error/20 bg-error/5 px-4 py-2 font-mono text-[11px] text-error">{error}</p>}
                <form onSubmit={send} className="flex items-center gap-2 border-t border-secondgrey/70 bg-surface-1 p-3">
                  <label htmlFor="chat-reply-input" className="sr-only">Write a reply</label>
                  <input
                    id="chat-reply-input"
                    value={text}
                    onChange={function (e) { setText(e.target.value); }}
                    placeholder={selectedClosed ? 'Reopen the conversation to reply' : 'Write a reply...'}
                    maxLength={1000}
                    disabled={selectedClosed}
                    className="input min-w-0 flex-1 py-2.5"
                  />
                  <button type="submit" disabled={!text.trim() || selectedClosed || sending || !connected} className="btn-primary shrink-0">
                    {sending ? 'Sending...' : 'Send'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
