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

  const inputClass = 'w-full border border-secondgrey bg-surface-0 px-3 py-2.5 text-sm text-whitish placeholder:text-muted focus:border-teal focus:outline-none';
  const statusLabel = online === true ? 'Online now' : online === false ? 'Offline' : 'Connecting...';
  const canType = online !== false && !closed;
  const placeholder = closed ? 'Conversation archived' : online === false ? 'Chat is offline' : 'Type a message...';

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Live chat"
          className="flex h-[440px] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col border border-secondgrey bg-surface-1 shadow-card"
        >
          <div className="flex items-center justify-between border-b border-secondgrey px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className={'h-2 w-2 rounded-full ' + (online ? 'bg-teal' : 'bg-muted')} />
              <div>
                <p className="font-display text-sm font-semibold text-whitish">Live chat</p>
                <p className="font-mono text-[10px] text-lightgrey">{statusLabel}</p>
              </div>
            </div>
            <button type="button" onClick={toggle} aria-label="Close chat" className="px-1 text-lightgrey transition-colors hover:text-teal">
              &#10005;
            </button>
          </div>

          {started ? (
            <>
              <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {messages.length === 0 && (
                  <p className="font-mono text-[11px] text-lightgrey">Say hello. Replies appear here.</p>
                )}
                {messages.map(function (message, index) {
                  const mine = message.from === 'visitor';
                  return (
                    <div key={index} className={mine ? 'flex justify-end' : 'flex justify-start'}>
                      <p
                        className={
                          'max-w-[82%] whitespace-pre-wrap break-words px-3 py-2 text-sm leading-6 ' +
                          (mine
                            ? 'border border-teal/40 bg-mint-soft text-whitish'
                            : 'border border-secondgrey bg-surface-2 text-whitish')
                        }
                      >
                        {message.text}
                      </p>
                    </div>
                  );
                })}
              </div>
              {closed && (
                <p className="border-t border-secondgrey bg-surface-0 px-4 py-2 font-mono text-[10px] leading-5 text-lightgrey">
                  This conversation was archived. <a href="/#contact" className="text-teal underline">Use the contact form</a> to reach me.
                </p>
              )}
              {!closed && online === false && (
                <p className="border-t border-secondgrey bg-surface-0 px-4 py-2 font-mono text-[10px] leading-5 text-lightgrey">
                  I am offline, so new messages are not delivered. <a href="/#contact" className="text-teal underline">Use the contact form</a>.
                </p>
              )}
              {error && <p role="alert" className="px-4 pb-1 font-mono text-[10px] text-error">{error}</p>}
              <form onSubmit={send} className="flex gap-2 border-t border-secondgrey p-3">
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
                  className="border border-teal-deep bg-teal-deep px-4 font-mono text-xs font-medium text-white transition-colors hover:bg-teal disabled:opacity-40"
                >
                  Send
                </button>
              </form>
            </>
          ) : online === true ? (
            <form onSubmit={submitName} className="flex flex-1 flex-col justify-center gap-4 px-6">
              <p className="font-display text-lg font-semibold text-whitish">Chat with me live</p>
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
              <button
                type="submit"
                className="border border-teal-deep bg-teal-deep px-4 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-white transition-colors hover:bg-teal"
              >
                Start chat
              </button>
              {error && <p role="alert" className="font-mono text-[10px] text-error">{error}</p>}
            </form>
          ) : online === false ? (
            <div className="flex flex-1 flex-col justify-center gap-4 px-6">
              <p className="font-display text-lg font-semibold text-whitish">I am offline right now</p>
              <p className="text-sm leading-6 text-lightgrey">Leave a message through the contact form and I will reply by email.</p>
              <a
                href="/#contact"
                onClick={toggle}
                className="border border-teal px-4 py-2.5 text-center font-mono text-xs font-medium uppercase tracking-wider text-teal transition-colors hover:bg-teal hover:text-white"
              >
                Go to the contact form
              </a>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center gap-2 px-6">
              <p className="font-display text-lg font-semibold text-whitish">Connecting...</p>
              <p className="text-sm leading-6 text-lightgrey">Checking whether live chat is available.</p>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? 'Close chat' : 'Open live chat'}
        className="relative flex items-center gap-2.5 border border-teal-deep bg-teal-deep px-4 py-3 font-mono text-xs font-medium uppercase tracking-wider text-white shadow-card transition-colors hover:bg-teal"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.6-.8L3 20l1.1-4.6A8.4 8.4 0 1 1 21 11.5z" />
        </svg>
        <span>{online ? 'Chat' : 'Message'}</span>
        {online === true && <span className="h-2 w-2 rounded-full bg-white" />}
        {unread > 0 && (
          <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[10px] text-teal-deep ring-2 ring-teal">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
