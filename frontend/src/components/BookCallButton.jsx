import { normalizeCalLink } from '../lib/calEmbed.js';
import { trackEvent } from '../lib/track.js';

/**
 * BookCallButton
 *
 * Renders a button with a `data-cal-link` attribute. Cal.com's official embed script
 * (initialised in PublicSite once a calendar link is configured) automatically opens the
 * booking flow in an in-page modal when any element with this attribute is clicked.
 *
 * If no valid Cal.com link is configured, it renders a clearly disabled control rather than
 * a dead link. Callers that want no disabled control (e.g. the navbar) can hide it instead.
 */
export default function BookCallButton({ calendarUrl, className, children, label = 'Book a call' }) {
  const calLink = normalizeCalLink(calendarUrl);

  if (!calLink) {
    return (
      <span className={className} title="Add a Cal.com link in Website Settings to enable booking" aria-disabled="true">
        {children}
      </span>
    );
  }

  function onClick() {
    trackEvent({ type: 'booking_click', label: label });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      data-cal-link={calLink}
      data-cal-config='{"layout":"month_view"}'
      className={className}
    >
      {children}
    </button>
  );
}
