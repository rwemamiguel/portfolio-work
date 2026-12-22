import { useAdminLive } from './AdminLive.jsx';

const LABELS = {
  inbox: 'Contact inbox',
  chat: 'Live chat',
  notifications: 'Notification',
  appointments: 'Appointments',
};

// Pop-up notifications (top right) for new contact messages, chat messages and alerts.
export default function ToastStack({ onNavigate }) {
  const { toasts, dismissToast, setFocusSession } = useAdminLive();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[80] flex w-[330px] max-w-[calc(100vw-2rem)] flex-col gap-2.5" aria-live="polite">
      {toasts.map(function (toast) {
        return (
          <button
            key={toast.id}
            type="button"
            onClick={function () {
              if (toast.sessionId) setFocusSession(toast.sessionId); // open that exact conversation
              if (onNavigate && toast.go) onNavigate(toast.go);
              dismissToast(toast.id);
            }}
            className="animate-pop rounded-2xl border border-teal/25 bg-surface-1/95 px-4 py-3 text-left shadow-soft backdrop-blur transition-all duration-200 hover:-translate-y-0.5 hover:border-teal/50 hover:bg-mint-soft/60"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">
              {LABELS[toast.go] || 'Update'}
            </p>
            <p className="mt-1 text-sm font-semibold text-whitish">{toast.title}</p>
            {toast.text && <p className="mt-0.5 truncate text-xs text-lightgrey">{toast.text}</p>}
          </button>
        );
      })}
    </div>
  );
}
