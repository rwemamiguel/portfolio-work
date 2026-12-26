/**
 * Logo
 *
 * Node-graph brand mark restored from the supplied identity image: a dark tile
 * with an orange filled top node connected by light lines to two white outlined
 * bottom nodes. The visible wordmark uses the preferred display name.
 */
export default function Logo({ size = 32, showWordmark = true, className = '', inverted = false, accentClass = 'text-acid' }) {
  const markSize = Math.max(24, Number(size) || 32);
  const fontSize = Math.max(14, Math.round(markSize * 0.55));

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Miguel Rwema">
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="62" height="62" rx="15" fill={inverted ? '#F5F5F4' : '#0B0C0F'} />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          stroke={inverted ? 'rgba(8,9,12,0.14)' : 'rgba(255,255,255,0.12)'}
          strokeWidth="1"
        />
        <path d="M32 21.5 18.5 38.5M32 21.5l13.5 17" stroke="#D4D4D8" strokeOpacity="0.78" strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="32" cy="17" r="7.5" fill="#F59E0B" />
        <circle cx="32" cy="17" r="7.5" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="1" />
        <circle cx="17.5" cy="44" r="6.75" fill={inverted ? '#F5F5F4' : '#0B0C0F'} stroke={inverted ? '#08090C' : '#F5F5F4'} strokeWidth="2.4" />
        <circle cx="46.5" cy="44" r="6.75" fill={inverted ? '#F5F5F4' : '#0B0C0F'} stroke={inverted ? '#08090C' : '#F5F5F4'} strokeWidth="2.4" />
      </svg>

      {showWordmark && (
        <span
          className="font-display font-semibold leading-none tracking-[-0.03em]"
          style={{ fontSize: fontSize + 'px' }}
        >
          <span className={inverted ? 'text-black' : 'text-white'}>Miguel </span>
          <span className={inverted ? 'text-black' : accentClass}>Rwema</span>
        </span>
      )}
    </div>
  );
}
