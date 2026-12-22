import { useMemo } from 'react';

// Skills grouped by category. `skills` is loaded once by PublicSite and shared with Hero.
export default function Skills({ skills }) {
  const categories = useMemo(function () {
    const seen = [];
    (skills || []).forEach(function (skill) {
      if (skill.category && !seen.includes(skill.category)) seen.push(skill.category);
    });
    return seen;
  }, [skills]);

  if (!skills || skills.length === 0) return null;

  return (
    <section id="skills" className="relative border-t border-white/10">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="inline-grid h-7 min-w-7 place-items-center rounded-full border border-white/15 bg-white/[0.05] px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white">
                04
              </span>
              <span className="h-px w-10 bg-gradient-to-r from-white/40 to-transparent" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Technical stack</span>
            </div>
            <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">Skills &amp; Services</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-lightgrey">
              Tools and technologies I use to design, build and ship dependable software.
            </p>
          </div>

          <span className="chip">
            {skills.length} {skills.length === 1 ? 'skill' : 'skills'}
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map(function (category, categoryIndex) {
            return (
              <div
                key={category}
                className="reveal group flex flex-col rounded-3xl border border-white/10 bg-surface-1/90 p-6 shadow-card backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-white/25 hover:shadow-lift"
              >
                <div className="mb-6 flex items-start justify-between gap-3">
                  <span className="icon-tile border-white/10 bg-white/[0.04] text-white">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M8 9l-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12" />
                    </svg>
                  </span>
                  <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.04] font-mono text-[9px] text-lightgrey transition-colors duration-300 group-hover:bg-white group-hover:text-black">
                    0{categoryIndex + 1}
                  </span>
                </div>

                <p className="border-b border-white/10 pb-4 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-white">{category}</p>

                <div className="mt-5 space-y-5">
                  {skills
                    .filter(function (skill) { return skill.category === category; })
                    .map(function (skill) {
                      const percentage = Math.min(100, Math.max(0, Number(skill.proficiency) || 0));
                      return (
                        <div key={skill.id}>
                          <div className="mb-2.5 flex items-center justify-between gap-3">
                            <span className="text-sm font-medium text-neutral-200">{skill.name}</span>
                            <span className="font-mono text-[10px] text-lightgrey">{percentage}%</span>
                          </div>
                          <div
                            className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                            role="progressbar"
                            aria-label={skill.name + ' proficiency'}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percentage}
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-neutral-400 to-white transition-all duration-700 ease-smooth"
                              style={{ width: percentage + '%' }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
