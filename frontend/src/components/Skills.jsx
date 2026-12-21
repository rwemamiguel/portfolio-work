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
    <section id="skills" className="border-t border-secondgrey/70">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="inline-grid h-7 min-w-7 place-items-center rounded-full bg-teal-deep px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white shadow-[0_8px_18px_-10px_rgba(17,94,89,0.9)]">
                04
              </span>
              <span className="h-px w-10 bg-gradient-to-r from-teal/50 to-transparent" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Technical stack</span>
            </div>
            <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-whitish sm:text-5xl">Skills</h2>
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
                className="reveal card-hover rounded-3xl border border-secondgrey/80 bg-white/90 p-6 shadow-card backdrop-blur"
              >
                <div className="mb-6 flex items-center justify-between gap-3 border-b border-secondgrey/70 pb-4">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-teal-deep">{category}</p>
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-mint-soft font-mono text-[9px] text-teal-deep">
                    0{categoryIndex + 1}
                  </span>
                </div>

                <div className="space-y-5">
                  {skills
                    .filter(function (skill) { return skill.category === category; })
                    .map(function (skill) {
                      const percentage = Math.min(100, Math.max(0, Number(skill.proficiency) || 0));
                      return (
                        <div key={skill.id}>
                          <div className="mb-2.5 flex items-center justify-between gap-3">
                            <span className="text-sm font-medium text-whitish">{skill.name}</span>
                            <span className="font-mono text-[10px] text-lightgrey">{percentage}%</span>
                          </div>
                          <div
                            className="relative h-1.5 w-full overflow-hidden rounded-full bg-mint-soft/80"
                            role="progressbar"
                            aria-label={skill.name + ' proficiency'}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percentage}
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-teal-deep to-teal transition-all duration-700 ease-smooth"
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
