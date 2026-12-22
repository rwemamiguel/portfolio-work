// The live status badge. The wording and availability come from Website Settings.
const STATUS = {
  available: { label: 'Available for work', dot: 'bg-acid', ping: true },
  coding: { label: 'Coding right now', dot: 'bg-acid', ping: true },
  busy: { label: 'Busy, replies may be slow', dot: 'bg-amber-400', ping: false },
  offline: { label: 'Offline', dot: 'bg-neutral-600', ping: false },
};

export function statusInfo(settings) {
  if (!settings) return { label: 'Status unavailable', dot: 'bg-neutral-500', ping: false };
  const base = STATUS[settings.status] || STATUS.available;
  const custom = typeof settings.statusText === 'string' ? settings.statusText.trim() : '';
  return { label: custom || base.label, dot: base.dot, ping: base.ping };
}

export default function StatusBadge({ settings }) {
  if (!settings) return null;
  const info = statusInfo(settings);
  return (
    <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-acid/25 bg-acid/[0.07] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-acid shadow-card backdrop-blur sm:text-[11px]">
      <span className="relative flex h-2 w-2">
        {info.ping && <span className={'absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ' + info.dot} />}
        <span className={'relative inline-flex h-2 w-2 rounded-full ' + info.dot} />
      </span>
      <span>{info.label}</span>
    </div>
  );
}
