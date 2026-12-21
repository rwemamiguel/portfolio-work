// First-load / route-load animation: rotating orbit rings around a vessel that fills with a
// rising liquid wave. Shown only while the initial bundle, a lazy route chunk or the admin
// session check is actually loading (no artificial delay), and CSS disables all motion under
// prefers-reduced-motion.

export default function InitialLoader({
  label = 'Loading portfolio',
  subtitle = 'Preparing your experience',
}) {
  return (
    <div className="initial-loader" role="status" aria-live="polite" aria-label={label}>
      <div className="initial-loader__stage" aria-hidden="true">
        <span className="initial-loader__halo" />
        <div className="loader-orbit loader-orbit--outer">
          <span className="loader-satellite" />
        </div>
        <div className="loader-orbit loader-orbit--inner">
          <span className="loader-satellite loader-satellite--alt" />
          <span className="loader-satellite loader-satellite--soft" />
        </div>
        <div className="initial-loader__vessel">
          <span className="loader-wave loader-wave--back" />
          <span className="loader-wave" />
          <span className="initial-loader__monogram">RM</span>
        </div>
      </div>

      <div className="initial-loader__copy">
        <p className="font-display text-xl font-semibold tracking-tight text-whitish">{label}</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-lightgrey">{subtitle}</p>
        <span className="initial-loader__track" aria-hidden="true">
          <span className="initial-loader__track-fill" />
        </span>
      </div>
    </div>
  );
}
