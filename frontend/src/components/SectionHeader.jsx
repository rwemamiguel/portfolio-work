// Same header style the other sections use: "02 ---- Label" above a big title.
export default function SectionHeader({ number, label, title, text }) {
  return (
    <div className="mb-12">
      <div className="mb-5 flex items-center gap-3">
        <span className="inline-grid h-7 min-w-7 place-items-center rounded-full bg-teal-deep px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white shadow-[0_8px_18px_-10px_rgba(17,94,89,0.9)]">
          {number}
        </span>
        <span className="h-px w-10 bg-gradient-to-r from-teal/50 to-transparent" />
        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">{label}</span>
      </div>
      <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-whitish sm:text-5xl">{title}</h2>
      {text && <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{text}</p>}
    </div>
  );
}
