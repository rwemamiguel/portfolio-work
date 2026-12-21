// Recommendations. PublicSite only renders this section when there is at least one item.
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function Testimonials({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="testimonials" className="border-t border-secondgrey/70">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="mb-12 grid items-end gap-8 lg:grid-cols-[1fr_260px]">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="inline-grid h-7 min-w-7 place-items-center rounded-full bg-teal-deep px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white shadow-[0_8px_18px_-10px_rgba(17,94,89,0.9)]">
                06
              </span>
              <span className="h-px w-10 bg-gradient-to-r from-teal/50 to-transparent" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Recommendations</span>
            </div>

            <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-whitish sm:text-5xl">Testimonials</h2>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">
              Feedback from people who have collaborated on projects and experienced the work firsthand.
            </p>
          </div>

          <div className="rounded-2xl border border-teal/15 bg-mint-soft/80 px-5 py-4 shadow-card">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-teal-deep">Recommendations</p>
            <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-whitish">
              {items.length} {items.length === 1 ? 'entry' : 'entries'}
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map(function (testimonial, index) {
            return (
              <article
                key={testimonial.id}
                className="reveal group card-hover relative flex flex-col overflow-hidden rounded-3xl border border-secondgrey/80 bg-white/95 p-6 shadow-card backdrop-blur"
              >
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-mint-soft font-display text-3xl leading-none text-teal-deep" aria-hidden="true">
                  &ldquo;
                </div>

                <blockquote className="mt-4 flex-1 text-sm leading-7 text-lightgrey">{testimonial.quote}</blockquote>

                <div className="mt-7 border-t border-secondgrey/70 pt-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-teal/15 bg-mint-soft font-mono text-[11px] font-medium text-teal-deep" aria-hidden="true">
                        {initials(testimonial.authorName)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-base font-semibold text-whitish">{testimonial.authorName}</p>
                        {testimonial.authorRole && <p className="mt-0.5 truncate text-xs text-teal-deep">{testimonial.authorRole}</p>}
                      </div>
                    </div>
                    <span className="font-mono text-[9px] text-lightgrey">0{index + 1}</span>
                  </div>
                </div>

                <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-gradient-to-r from-teal-deep to-teal transition-all duration-500 group-hover:w-full" aria-hidden="true" />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
