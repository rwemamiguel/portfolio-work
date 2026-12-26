/**
 * Logo
 *
 * Uses the supplied favicon identity mark from the `favicons/` folder so the
 * header, footer, blog shell, admin login and dashboard all share one brand.
 */
export default function Logo({ size = 32, showWordmark = true, className = '', inverted = false, accentClass = 'text-acid' }) {
  const markSize = Math.max(24, Number(size) || 32);
  const fontSize = Math.max(14, Math.round(markSize * 0.55));

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Miguel Rwema">
      <img
        src="/favicon.svg"
        width={markSize}
        height={markSize}
        alt=""
        aria-hidden="true"
        draggable="false"
        className="shrink-0 rounded-[22%]"
      />

      {showWordmark && (
        <span
          className="font-display font-semibold leading-none tracking-[-0.03em]"
          style={{ fontSize: fontSize + 'px' }}
        >
          <span className={inverted ? 'text-black' : 'text-white'}>Miguel </span>
          <span className={inverted ? 'text-black' : accentClass}>Rwema</span>
        </span>
      )}
    </span>
  );
}
