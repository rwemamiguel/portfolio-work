// Recommendations. PublicSite only renders this section when there is at least one item.
export default function Testimonials({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="testimonials" className="border-t border-secondgrey">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="mb-12 grid items-end gap-8 lg:grid-cols-[1fr_280px]">
          <div>
            <div className="mb-5 flex items-center gap-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-teal">06</span>
              <span className="h-px w-12 bg-secondgrey" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Recommendations</span>
            </div>

            <h2 className="reveal font-display text-4xl font-semibold text-whitish sm:text-5xl">Testimonials</h2>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">
              Feedback from people who have collaborated on projects and experienced the work firsthand.
            </p>
          </div>

          <div className="border-y border-secondgrey py-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-teal-deep">Recommendations</p>
            <p className="mt-2 font-display text-xl font-semibold text-whitish">
              {items.length} {items.length === 1 ? 'entry' : 'entries'}
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map(function (testimonial, index) {
            return (
              <article
                key={testimonial.id}
                className="group relative border border-secondgrey bg-surface-1 p-6 transition-all duration-500 hover:-translate-y-1 hover:border-teal/40 hover:bg-surface-2 hover:shadow-card"
              >
                <div className="font-display text-4xl leading-none text-teal/40" aria-hidden="true">&ldquo;</div>

                <blockquote className="mt-3 text-sm leading-7 text-lightgrey">{testimonial.quote}</blockquote>

                <div className="mt-8 border-t border-secondgrey pt-5">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="font-display text-base font-semibold text-whitish">{testimonial.authorName}</p>
                      {testimonial.authorRole && <p className="mt-1 text-xs text-teal-deep">{testimonial.authorRole}</p>}
                    </div>
                    <span className="font-mono text-[9px] text-lightgrey">0{index + 1}</span>
                  </div>
                </div>

                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-teal transition-all duration-500 group-hover:w-full" />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
