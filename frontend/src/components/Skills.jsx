import { useMemo } from 'react';

// Category icon shown in the acid tile, matching the reference services cards.
const CATEGORY_ICONS = {
  Languages: 'M8 9l-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12',
  Frontend: 'M3 5h18v12H3zM8 21h8M12 17v4',
  Backend: 'M4 6h16v5H4zM4 13h16v5H4zM7.5 8.5h.01M7.5 15.5h.01',
  Databases: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  DevOps: 'M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.2 4.2M14.2 14.2l4.2 4.2M18.4 5.6l-4.2 4.2M9.8 14.2l-4.2 4.2',
  Cloud: 'M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 18H7z',
  Mobile: 'M8 3h8v18H8zM11 18h2',
  Tools: 'M14.7 6.3a4 4 0 0 0-5.2 5.2L3 18l3 3 6.5-6.5a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.4-.4-.4-2.4z',
  Other: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5',
};

function iconFor(category) {
  if (CATEGORY_ICONS[category]) return CATEGORY_ICONS[category];
  if (/backend|database/i.test(category)) return CATEGORY_ICONS.Databases;
  if (/frontend|web/i.test(category)) return CATEGORY_ICONS.Frontend;
  if (/cloud|devops/i.test(category)) return CATEGORY_ICONS.DevOps;
  return CATEGORY_ICONS.Other;
}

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
    <section id="skills" className="relative border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="mb-9 flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
            <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
            Skills &amp; services
          </p>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
            {skills.length} {skills.length === 1 ? 'skill' : 'skills'} · {categories.length} {categories.length === 1 ? 'area' : 'areas'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {categories.map(function (category, categoryIndex) {
            const items = skills.filter(function (skill) { return skill.category === category; });
            return (
              <div
                key={category}
                className="reveal group flex flex-col rounded-xl border border-white/[0.07] bg-[#101114] p-5 transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-acid/40 hover:shadow-lift"
              >
                <div className="mb-5 flex items-start justify-between gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-lg border border-acid/20 bg-acid/[0.08] text-acid transition-colors duration-300 group-hover:bg-acid group-hover:text-black">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={iconFor(category)} />
                    </svg>
                  </span>
                  <span className="font-mono text-[10px] text-neutral-600">0{categoryIndex + 1}</span>
                </div>

                <h3 className="font-display text-base font-semibold tracking-tight text-white">{category}</h3>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                  {items.length} {items.length === 1 ? 'skill' : 'skills'}
                </p>

                <div className="mt-5 space-y-4 border-t border-white/[0.06] pt-4">
                  {items.map(function (skill) {
                    const percentage = Math.min(100, Math.max(0, Number(skill.proficiency) || 0));
                    return (
                      <div key={skill.id}>
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="truncate text-xs font-medium text-neutral-200">{skill.name}</span>
                          <span className="shrink-0 font-mono text-[9px] text-acid">{percentage}%</span>
                        </div>
                        <div
                          className="relative h-1 w-full overflow-hidden rounded-full bg-white/[0.08]"
                          role="progressbar"
                          aria-label={skill.name + ' proficiency'}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={percentage}
                        >
                          <div
                            className="h-full rounded-full bg-acid transition-all duration-700 ease-smooth"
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
