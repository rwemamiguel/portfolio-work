/**
 * Logo
 *
 * Initials wordmark with an accent underscore, matching the reference portfolio mark.
 * `accentClass` lets the admin shell recolor the underscore to its indigo accent.
 */
export default function Logo({ size = 32, showWordmark = true, className = '', inverted = false, accentClass = 'text-acid' }) {
  const fontSize = Math.max(16, Math.round(Number(size) * 1.05));
  return (
    <div className={`flex items-center gap-2 ${className}`} aria-label="Rwema Miguel">
      <span
        aria-hidden="true"
        className={
          'font-display font-bold leading-none tracking-[-0.05em] ' +
          (inverted ? 'text-black' : 'text-white')
        }
        style={{ fontSize: fontSize + 'px' }}
      >
        RM<span className={accentClass}>_</span>
      </span>
      {showWordmark && (
        <span className="sr-only">Rwema Miguel{inverted ? '' : ' — portfolio'}</span>
      )}
    </div>
  );
}
