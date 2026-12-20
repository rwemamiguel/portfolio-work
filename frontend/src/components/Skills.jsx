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
    <section id="skills" className="border-t border-secondgrey">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="mb-12 flex items-end justify-between gap-6">
          <div>
            <div className="mb-5 flex items-center gap-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-teal">04</span>
              <span className="h-px w-12 bg-secondgrey" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Technical stack</span>
            </div>

            <h2 className="reveal font-display text-4xl font-semibold text-whitish sm:text-5xl">Skills</h2>
          </div>

          <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey sm:block">
            {skills.length} {skills.length === 1 ? 'skill' : 'skills'}
          </span>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map(function (category, categoryIndex) {
            return (
              <div key={category}>
                <div className="mb-6 flex items-center justify-between border-b border-secondgrey pb-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">{category}</p>
                  <span className="font-mono text-[9px] text-lightgrey">0{categoryIndex + 1}</span>
                </div>

                <div className="space-y-6">
                  {skills
                    .filter(function (skill) { return skill.category === category; })
                    .map(function (skill) {
                      const percentage = Math.min(100, Math.max(0, Number(skill.proficiency) || 0));
                      return (
                        <div key={skill.id}>
                          <div className="mb-2 flex items-center justify-between gap-3">
                            <span className="text-sm text-whitish">{skill.name}</span>
                            <span className="font-mono text-[9px] text-lightgrey">{percentage}%</span>
                          </div>
                          <div
                            className="relative h-[2px] w-full bg-secondgrey"
                            role="progressbar"
                            aria-label={skill.name + ' proficiency'}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percentage}
                          >
                            <div className="h-full bg-teal transition-all duration-700" style={{ width: percentage + '%' }} />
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
