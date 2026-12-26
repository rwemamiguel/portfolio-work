// Recommendations. PublicSite only renders this section when there is at least one item.
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function Testimonials({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="testimonials" className="border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
            <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
            Testimonials
          </p>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
            {String(items.length).padStart(2, '0')} {items.length === 1 ? 'recommendation' : 'recommendations'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map(function (testimonial, index) {
            return (
              <article
                key={testimonial.id}
                className="reveal group relative flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#101114] p-6 shadow-card transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-acid/35 hover:shadow-lift"
              >
                <span className="font-display text-5xl leading-none text-acid" aria-hidden="true">&ldquo;</span>

                <blockquote className="mt-3 flex-1 text-sm leading-7 text-neutral-300">{testimonial.quote}</blockquote>

                <div className="mt-7 border-t border-white/[0.07] pt-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-acid/25 bg-acid/[0.08] font-mono text-[11px] font-medium text-acid" aria-hidden="true">
                        {initials(testimonial.authorName)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold text-white">{testimonial.authorName}</p>
                        {testimonial.authorRole && <p className="mt-0.5 truncate font-mono text-[9.5px] uppercase tracking-[0.1em] text-acid/80">{testimonial.authorRole}</p>}
                      </div>
                    </div>
                    <span className="font-mono text-[9px] text-neutral-600">0{index + 1}</span>
                  </div>
                </div>

                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-acid transition-all duration-500 group-hover:w-full" aria-hidden="true" />
              </article>
            );
          })}
        </div>

        {items.length > 1 && (
          <div className="mt-8 flex items-center justify-center gap-1.5" aria-hidden="true">
            {items.map(function (_, index) {
              return (
                <span
                  key={index}
                  className={'h-1.5 rounded-full ' + (index === 0 ? 'w-4 bg-acid' : 'w-1.5 bg-white/20')}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
