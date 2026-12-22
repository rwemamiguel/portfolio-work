/**
 * Logo
 *
 * The mark: three nodes connected by lines in a triangle. It's meant to read
 * as three-tier architecture -- frontend, backend, database -- meeting at a
 * single point at the top, which stands for the one person who owns all
 * three (you). Monochrome mark tuned for the dark theme.
 */
export default function Logo({ size = 32, showWordmark = true, className = '', inverted = false }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <line x1="20" y1="8" x2="9" y2="30" className="stroke-white/45" strokeWidth="2" />
        <line x1="20" y1="8" x2="31" y2="30" className="stroke-white/45" strokeWidth="2" />
        <line x1="9" y1="30" x2="31" y2="30" className="stroke-white/25" strokeWidth="2" />

        <circle cx="9" cy="30" r="4.5" className={inverted ? 'fill-black stroke-black' : 'fill-slate stroke-white/70'} strokeWidth="2" />
        <circle cx="31" cy="30" r="4.5" className={inverted ? 'fill-black stroke-black' : 'fill-slate stroke-white/70'} strokeWidth="2" />

        <circle cx="20" cy="8" r="6" className={inverted ? 'fill-black' : 'fill-white'} />
      </svg>

      {showWordmark && (
        <span className={'font-display text-lg font-semibold tracking-tight ' + (inverted ? 'text-black' : 'text-white')}>
          RWEMA<span className={inverted ? 'text-neutral-500' : 'text-neutral-500'}>MIGUEL</span>
        </span>
      )}
    </div>
  );
}
