// Section header style used across the public portfolio: numbered chip + monospace label + headline.
export default function SectionHeader({ number, label, title, text }) {
  return (
    <div className="mb-12">
      <div className="mb-5 flex items-center gap-3">
        <span className="inline-grid h-7 min-w-7 place-items-center rounded-full border border-white/15 bg-white/[0.05] px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white">
          {number}
        </span>
        <span className="h-px w-10 bg-gradient-to-r from-white/40 to-transparent" />
        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">{label}</span>
      </div>
      <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">{title}</h2>
      {text && <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{text}</p>}
    </div>
  );
}
