import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { closeVisitorSocket, getVisitorSocket } from '../lib/socket.js';

const ERRORS = {
  offline: 'The chat just went offline. Please use the contact form instead.',
  'slow-down': 'Slow down a little, then try again.',
  limit: 'This conversation is full. Please email me instead.',
  closed: 'This conversation was archived. Please use the contact form instead.',
  empty: 'Write a message first.',
  'no-session': 'Start a conversation first.',
  server: 'Something went wrong. Please try again.',
};

function readName() {
  try { return localStorage.getItem('chatName') || ''; } catch (err) { return ''; }
}

const inputClass =
  'w-full rounded-xl border border-secondgrey/80 bg-white px-3.5 py-2.5 text-sm text-whitish placeholder:text-muted/80 shadow-[inset_0_1px_2px_rgba(36,50,71,0.03)] transition-all duration-200 focus:border-teal focus:outline-none focus:ring-4 focus:ring-teal/10 disabled:cursor-not-allowed disabled:opacity-50';

// Floating live-chat button. Chat is only open while the admin dashboard is open and accepting chats;
// otherwise the panel honestly says the owner is offline and points to the contact form.
export default function ChatWidget() {
  const { pathname } = useLocation();
  const hidden = pathname.startsWith('/admin');

  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(null); // null = still checking with the server
  const [started, setStarted] = useState(false);
  const [closed, setClosed] = useState(false);
  const [messages, setMessages] = useState([]);
  const [nameInput, setNameInput] = useState(readName());
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);

  // Refs let socket handlers see the latest values without re-subscribing
  const openRef = useRef(false);
  const startedRef = useRef(false);
  const closedRef = useRef(false);
  const listRef = useRef(null);

  function startChat(name) {
    const socket = getVisitorSocket();
    socket.emit('chat:start', { name: name || '' }, function (result) {
      if (result && result.ok) {
        startedRef.current = true;
        setStarted(true);
        const isClosed = Boolean(result.closed || (result.status && result.status !== 'open'));
        closedRef.current = isClosed;
        setClosed(isClosed);
        setMessages(Array.isArray(result.messages) ? result.messages : []);
        setError('');
        if (typeof result.name === 'string' && result.name && result.name !== 'Visitor') {
          try { localStorage.setItem('chatName', result.name); } catch (err) { /* storage blocked */ }
        }
      } else if (result && result.error === 'slow-down') {
        setError(ERRORS['slow-down']);
      } else if (result && result.error === 'offline') {
        setOnline(false);
      } else {
        setError(ERRORS.server);
      }
    });
  }

  useEffect(function () {
    if (hidden) {
      setOpen(false);
      openRef.current = false;
      closeVisitorSocket();
      return undefined;
    }

    const socket = getVisitorSocket();

    function onPresence(data) { setOnline(Boolean(data && data.online)); }
    function onMessage(data) {
      if (!data || !data.message) return;
      setMessages(function (previous) { return previous.concat([data.message]); });
      if (!openRef.current && data.message.from === 'admin') {
        setUnread(function (n) { return n + 1; });
      }
    }
    function onClosed() {
      closedRef.current = true;
      setClosed(true);
    }
    function onConnect() {
      // After a reconnect the server forgot which chat room this socket was in.
      if (startedRef.current) startChat(readName());
    }

    socket.on('admin:presence', onPresence);
    socket.on('chat:message', onMessage);
    socket.on('chat:closed', onClosed);
    socket.on('connect', onConnect);
    return function () {
      socket.off('admin:presence', onPresence);
      socket.off('chat:message', onMessage);
      socket.off('chat:closed', onClosed);
      socket.off('connect', onConnect);
    };
  }, [hidden]);

  // Keep the newest message in view
  useEffect(function () {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open, started]);

  function toggle() {
    const next = !open;
    setOpen(next);
    openRef.current = next;
    if (next) {
      setUnread(0);
      setError('');
      // Returning visitor: bring their conversation back (works even when chat is offline)
      if (!startedRef.current && readName()) startChat(readName());
    }
  }

  function submitName(event) {
    event.preventDefault();
    const name = nameInput.trim();
    if (!name) return;
    try { localStorage.setItem('chatName', name); } catch (err) { /* storage blocked */ }
    startChat(name);
  }

  function send(event) {
    event.preventDefault();
    const value = text.trim();
    if (!value || sending || closed) return;
    setSending(true);
    getVisitorSocket().emit('chat:message', { text: value }, function (result) {
      setSending(false);
      if (result && result.ok) {
        setText('');
        setError('');
      } else {
        const code = result && result.error;
        if (code === 'closed') {
          closedRef.current = true;
          setClosed(true);
        }
        setError(ERRORS[code] || ERRORS.server);
      }
    });
  }

  if (hidden) return null;

  const statusLabel = online === true ? 'Online now' : online === false ? 'Offline' : 'Connecting...';
  const canType = online !== false && !closed;
  const placeholder = closed ? 'Conversation archived' : online === false ? 'Chat is offline' : 'Type a message...';

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Live chat"
          className="flex h-[460px] w-[350px] max-w-[calc(100vw-2.5rem)] animate-pop flex-col overflow-hidden rounded-3xl border border-secondgrey/80 bg-white/95 shadow-soft backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-secondgrey/70 bg-gradient-to-r from-mint-soft/90 via-white to-white px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="relative grid h-9 w-9 place-items-center rounded-2xl border border-teal/15 bg-white text-teal-deep shadow-card">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.6-.8L3 20l1.1-4.6A8.4 8.4 0 1 1 21 11.5z" />
                </svg>
                <span className={'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ' + (online === true ? 'bg-teal' : online === false ? 'bg-muted' : 'animate-pulse bg-warning')} aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-whitish">Live chat</p>
                <p className="font-mono text-[10px] text-lightgrey">{statusLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggle}
              aria-label="Close chat"
              className="grid h-8 w-8 place-items-center rounded-full text-lightgrey transition-colors hover:bg-mint-soft hover:text-teal-deep"
            >
              &#10005;
            </button>
          </div>

          {started ? (
            <>
              <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-0/40 px-4 py-4">
                {messages.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-secondgrey/80 bg-white/70 px-4 py-3 text-center font-mono text-[11px] text-lightgrey">
                    Say hello. Replies appear here.
                  </p>
                )}
                {messages.map(function (message, index) {
                  const mine = message.from === 'visitor';
                  return (
                    <div key={index} className={mine ? 'flex justify-end' : 'flex justify-start'}>
                      <p
                        className={
                          'max-w-[82%] whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-6 shadow-[0_8px_20px_-18px_rgba(36,50,71,0.4)] ' +
                          (mine
                            ? 'rounded-2xl rounded-br-md border border-teal/20 bg-mint-soft text-whitish'
                            : 'rounded-2xl rounded-bl-md border border-secondgrey/80 bg-white text-whitish')
                        }
                      >
                        {message.text}
                      </p>
                    </div>
                  );
                })}
              </div>
              {closed && (
                <p className="border-t border-secondgrey/70 bg-surface-0/70 px-4 py-2.5 font-mono text-[10px] leading-5 text-lightgrey">
                  This conversation was archived. <a href="/#contact" className="text-teal underline underline-offset-2">Use the contact form</a> to reach me.
                </p>
              )}
              {!closed && online === false && (
                <p className="border-t border-secondgrey/70 bg-surface-0/70 px-4 py-2.5 font-mono text-[10px] leading-5 text-lightgrey">
                  I am offline, so new messages are not delivered. <a href="/#contact" className="text-teal underline underline-offset-2">Use the contact form</a>.
                </p>
              )}
              {error && <p role="alert" className="border-t border-error/20 bg-error/5 px-4 py-2 font-mono text-[10px] text-error">{error}</p>}
              <form onSubmit={send} className="flex items-center gap-2 border-t border-secondgrey/70 bg-white p-3">
                <input
                  value={text}
                  onChange={function (e) { setText(e.target.value); }}
                  maxLength={1000}
                  placeholder={placeholder}
                  disabled={!canType}
                  className={inputClass}
                  aria-label="Message"
                />
                <button
                  type="submit"
                  disabled={sending || !canType || !text.trim()}
                  className="btn-primary shrink-0 rounded-xl px-4 py-2.5 text-xs"
                >
                  {sending ? '...' : 'Send'}
                </button>
              </form>
            </>
          ) : online === true ? (
            <form onSubmit={submitName} className="flex flex-1 flex-col justify-center gap-4 px-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-mint-soft text-teal-deep">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.6-.8L3 20l1.1-4.6A8.4 8.4 0 1 1 21 11.5z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <p className="font-display text-lg font-semibold tracking-tight text-whitish">Chat with me live</p>
              <p className="text-sm leading-6 text-lightgrey">I am online right now. What should I call you?</p>
              <input
                value={nameInput}
                onChange={function (e) { setNameInput(e.target.value); }}
                maxLength={40}
                placeholder="Your name"
                required
                className={inputClass}
                aria-label="Your name"
              />
              <button type="submit" className="btn-primary w-full">
                Start chat
              </button>
              {error && <p role="alert" className="font-mono text-[10px] text-error">{error}</p>}
            </form>
          ) : online === false ? (
            <div className="flex flex-1 flex-col justify-center gap-4 px-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface-0 text-lightgrey">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <p className="font-display text-lg font-semibold tracking-tight text-whitish">I am offline right now</p>
              <p className="text-sm leading-6 text-lightgrey">Leave a message through the contact form and I will reply by email.</p>
              <a href="/#contact" onClick={toggle} className="btn-primary w-full">
                Go to the contact form
              </a>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center gap-4 px-6" role="status" aria-live="polite">
              <span className="sr-only">Connecting to live chat...</span>
              <div aria-hidden="true" className="space-y-3">
                <span className="skeleton h-4 w-2/5" />
                <span className="skeleton h-3 w-4/5" />
                <span className="skeleton h-16 w-full rounded-2xl" />
                <div className="flex gap-2">
                  <span className="skeleton h-10 flex-1 rounded-xl" />
                  <span className="skeleton h-10 w-20 rounded-xl" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? 'Close chat' : 'Open live chat'}
        className="group relative flex items-center gap-2.5 rounded-full border border-teal-deep/40 bg-gradient-to-r from-teal-deep to-teal px-4 py-3 font-mono text-xs font-medium uppercase tracking-wider text-white shadow-soft transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:shadow-glow"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="transition-transform duration-300 group-hover:scale-110">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.6-.8L3 20l1.1-4.6A8.4 8.4 0 1 1 21 11.5z" />
        </svg>
        <span>{online ? 'Chat' : 'Message'}</span>
        {online === true && <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />}
        {unread > 0 && (
          <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[10px] text-teal-deep shadow-card ring-2 ring-teal">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
