// First-load / route-load animation: a runner pacing above an indeterminate track,
// signing off with the portfolio owner's name. Shown only while the initial bundle,
// a lazy route chunk or the admin session check is actually loading (no artificial
// delay), and CSS disables all motion under prefers-reduced-motion.

export default function InitialLoader({
  label = 'Loading portfolio',
}) {
  return (
    <div className="initial-loader" role="status" aria-live="polite" aria-label={label}>
      <div className="initial-loader__stage" aria-hidden="true">
        <span className="initial-loader__glow" />

        <svg className="runner" viewBox="0 0 132 132" fill="none" aria-hidden="true">
          <g className="runner__figure">
            {/* Trailing arm */}
            <g className="runner__arm runner__arm--back">
              <path className="runner__limb" d="M82 54 L65 63 L57 77" />
            </g>

            {/* Trailing leg */}
            <g className="runner__leg runner__leg--back">
              <path className="runner__limb" d="M62 79 L46 89 L35 100" />
              <path className="runner__foot" d="M35 100 L24 96" />
            </g>

            {/* Torso, neck and head */}
            <path className="runner__torso" d="M62 80 Q70 66 82 54" />
            <path className="runner__neck" d="M82 54 L90 43" />
            <circle className="runner__head" cx="93" cy="35" r="10.5" />

            {/* Leading leg */}
            <g className="runner__leg runner__leg--front">
              <path className="runner__limb" d="M62 79 L81 89 L72 105" />
              <path className="runner__foot" d="M72 105 L87 108" />
            </g>

            {/* Leading arm */}
            <g className="runner__arm runner__arm--front">
              <path className="runner__limb" d="M82 54 L97 66 L107 55" />
            </g>
          </g>
        </svg>

        <span className="initial-loader__track">
          <span className="initial-loader__track-fill" />
        </span>
      </div>

      <p className="initial-loader__name" aria-hidden="true">Miguel Rwema...</p>
    </div>
  );
}
