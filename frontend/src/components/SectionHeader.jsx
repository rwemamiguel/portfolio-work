// Same header style the other sections use: "02 ---- Label" above a big title.
export default function SectionHeader({ number, label, title, text }) {
  return (
    <div className="mb-12">
      <div className="mb-5 flex items-center gap-4">
        <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-orange">{number}</span>
        <span className="h-px w-12 bg-secondgrey" />
        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey/50">{label}</span>
      </div>
      <h2 className="reveal font-display text-4xl font-semibold text-whitish sm:text-5xl">{title}</h2>
      {text && <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{text}</p>}
    </div>
  );
}
