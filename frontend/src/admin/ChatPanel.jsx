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

const ERROR_TEXT = {
  offline: 'You are offline. Reconnect before replying.',
  'slow-down': 'Slow down a little, then try again.',
  limit: 'This conversation is full.',
  closed: 'This conversation was archived.',
  empty: 'Write a message first.',
  'no-session': 'This conversation no longer exists.',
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
  } = useAdminLive();

  const [statusFilter, setStatusFilter] = useState('open');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [sending, setSending] = useState(false);
  const [working, setWorking] = useState('');
  const listRef = useRef(null);
  const knownSelectedRef = useRef(false); // true once the selected id has been seen in the loaded list

  // Arriving from a toast: open that conversation wherever it is in the filters.
  useEffect(function () {
    if (!focusSession) return;
    knownSelectedRef.current = false;
    setSelectedId(focusSession);
    setStatusFilter('all');
    setSearch('');
    setError('');
    setActionError('');
    setFocusSession(null);
  }, [focusSession, setFocusSession]);

  const visible = useMemo(function () {
    const needle = search.trim().toLowerCase();
    return sessions
      .filter(function (session) {
        if (statusFilter === 'open' && session.status === 'closed') return false;
        if (statusFilter === 'closed' && session.status !== 'closed') return false;
        if (!needle) return true;
        if (String(session.name || '').toLowerCase().indexOf(needle) !== -1) return true;
        return (session.messages || []).some(function (message) {
          return String(message.text || '').toLowerCase().indexOf(needle) !== -1;
        });
      })
      .sort(function (a, b) { return new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0); });
  }, [sessions, statusFilter, search]);

  const selected = sessions.find(function (s) { return s.id === selectedId; }) || null;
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
    if (sessions.some(function (s) { return s.id === selectedId; })) {
      knownSelectedRef.current = true;
      return;
    }
    if (knownSelectedRef.current && !chatsLoading) {
      knownSelectedRef.current = false;
      setSelectedId(null);
    }
  }, [sessions, selectedId, chatsLoading]);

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
      await markChatUnread(selected.id);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setWorking('');
    }
  }

  function remove() {
    if (!selected) return;
    if (!window.confirm('Delete this conversation permanently?')) return;
    setWorking('delete');
    setActionError('');
    removeChat(selected.id)
      .then(function () {
        knownSelectedRef.current = false;
        setSelectedId(null);
      })
      .catch(function (err) { setActionError(err.message); })
      .finally(function () { setWorking(''); });
  }

  const onlineNow = accepting && connected;
  const totalUnread = sessions.filter(function (s) { return s.unreadByAdmin && s.status !== 'closed'; }).length;

  return (
    <div className="animate-enter space-y-4">
      {/* Availability bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-secondgrey/80 bg-surface-1/95 px-4 py-3.5 shadow-card backdrop-blur sm:px-5">
        <div className="flex items-center gap-3">
          <span className={'relative h-2.5 w-2.5 shrink-0 rounded-full ' + (onlineNow ? 'bg-teal' : 'bg-muted')}>
            {onlineNow && <span className="absolute inset-0 animate-ping rounded-full bg-teal opacity-50" />}
          </span>
          <div>
            <p className="text-sm font-medium text-whitish">
              {accepting ? 'Accepting live chats' : 'Chat is switched off'}
              {connected ? '' : ' · reconnecting'}
            </p>
            <p className="mt-0.5 font-mono text-[10px] leading-5 text-lightgrey">
              {chatOnline
                ? 'Visitors can start a chat right now. Live chat is available only while a dashboard tab stays open.'
                : 'No dashboard tab is accepting chats, so the public chat button tells visitors you are offline.'}
              {totalUnread > 0 ? ' · ' + totalUnread + ' unread' : ''}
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
                onClick={function () { setStatusFilter(option.value); }}
                className={'rounded-full px-3.5 py-1.5 font-mono text-[11px] transition-all duration-200 ' + (active ? 'bg-acid text-black shadow-[0_8px_16px_-12px_rgba(198,244,50,0.45)]' : 'text-lightgrey hover:bg-mint-soft hover:text-whitish')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <input
          type="search"
          aria-label="Search conversations"
          placeholder="Search by visitor name or message text..."
          value={search}
          onChange={function (e) { setSearch(e.target.value); }}
          className="input-sm"
        />
      </div>

      {chatsLoading && sessions.length === 0 ? (
        <ConversationsSkeleton />
      ) : visible.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-secondgrey bg-surface-1/80 px-6 py-14 text-center text-sm leading-6 text-lightgrey">
          {sessions.length === 0
            ? 'No conversations yet. They appear here the moment a visitor writes in the chat widget.'
            : 'No conversations match these filters.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="max-h-[38vh] overflow-y-auto rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur lg:max-h-[65vh]">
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
                    (active ? 'bg-mint-soft/70' : 'hover:bg-mint-soft/35')
                  }
                >
                  {active && <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-teal" />}
                  <div className="flex items-center gap-2">
                    {session.unreadByAdmin && session.status !== 'closed' && <span className="h-2 w-2 shrink-0 rounded-full bg-teal" aria-label="Unread" />}
                    <span className={'truncate text-sm ' + (session.unreadByAdmin ? 'font-semibold text-whitish' : 'text-whitish')}>{session.name || 'Visitor'}</span>
                    <span className="ml-auto shrink-0 font-mono text-[10px] text-lightgrey">{formatShortDateTime(session.lastMessageAt)}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-lightgrey">{last ? last.text : 'No messages yet'}</p>
                  {session.status === 'closed' && <span className="badge mt-2 border-secondgrey text-lightgrey">Archived</span>}
                </button>
              );
            })}
          </div>

          <div className="flex h-[60vh] min-h-[380px] flex-col overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur lg:h-[65vh] lg:min-h-[420px]">
            {!selected ? (
              <div className="m-auto max-w-xs px-6 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-teal/15 bg-mint-soft text-teal-deep">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
                  </svg>
                </span>
                <p className="mt-4 font-display text-lg font-semibold text-whitish">Select a conversation</p>
                <p className="mt-2 text-sm leading-6 text-lightgrey">Replies you send here appear in the visitor&apos;s chat widget in real time.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-secondgrey/70 bg-gradient-to-r from-mint-soft/50 to-surface-1 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-whitish">
                      {selected.name || 'Visitor'}
                      <span className={'badge ml-2 ' + (selectedClosed ? 'border-secondgrey text-lightgrey' : 'border-teal/40 bg-mint-soft text-teal-deep')}>
                        {selectedClosed ? 'Archived' : 'Open'}
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-lightgrey">
                      Started {formatShortDateTime(selected.createdAt)} · last activity {formatShortDateTime(selected.lastMessageAt)}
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
                              (mine ? 'rounded-2xl rounded-br-md border border-teal/20 bg-mint-soft' : 'rounded-2xl rounded-bl-md border border-secondgrey/80 bg-surface-1')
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
