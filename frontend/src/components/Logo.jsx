/**
 * Logo
 *
 * The mark: three nodes connected by lines in a triangle. It's meant to read
 * as three-tier architecture -- frontend, backend, database -- meeting at a
 * single point at the top, which stands for the one person who owns all
 * three (you). The top node is filled solid in the primary accent; the two
 * base nodes are outline-only, so the eye reads a hierarchy (one thing sits
 * above, two things support it) rather than three identical dots.
 *
 * `showWordmark` pairs the mark with your name/initials. Replace the
 * placeholder text below with your actual name or initials.
 */
export default function Logo({ size = 32, showWordmark = true, className = '' }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        {/* connecting lines drawn first so the nodes sit on top of them */}
        <line x1="20" y1="8" x2="9" y2="30" className="stroke-teal/50" strokeWidth="2" />
        <line x1="20" y1="8" x2="31" y2="30" className="stroke-teal/50" strokeWidth="2" />
        <line x1="9" y1="30" x2="31" y2="30" className="stroke-secondgrey" strokeWidth="2" />

        {/* base nodes: frontend + backend/database, outline only */}
        <circle cx="9" cy="30" r="4.5" className="fill-white stroke-teal/60" strokeWidth="2" />
        <circle cx="31" cy="30" r="4.5" className="fill-white stroke-teal/60" strokeWidth="2" />

        {/* apex node: the engineer, solid accent fill */}
        <circle cx="20" cy="8" r="6" className="fill-teal" />
      </svg>

      {showWordmark && (
        <span className="font-display text-lg font-semibold tracking-tight text-whitish">
          RWEMA<span className="text-teal">MIGUEL</span>
        </span>
      )}
    </div>
  );
}
