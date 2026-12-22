// Section header used by GitHub / Experience style sections:
// acid-lime monospace label + optional white headline.
export default function SectionHeader({ label, title, text }) {
  return (
    <div className="mb-10">
      <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
        <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
        {label}
      </p>
      {title && (
        <h2 className="reveal mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
      )}
      {text && <p className="mt-4 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{text}</p>}
    </div>
  );
}
