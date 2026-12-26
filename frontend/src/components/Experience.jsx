import { formatMonth } from '../lib/format.js';

// Experience copy should read as finished sentences/phrases: strip trailing
// ellipses and repeated dots, then add a period when a phrase has no ending.
function cleanPhrase(value) {
  let text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  text = text.replace(/(?:\s*(?:\.{2,}|…+))+\s*$/g, '').trim();
  if (!text) return '';
  if (!/[.!?]["')\]]?$/.test(text)) text += '.';
  return text;
}

// Work experience timeline matching the reference: date column, acid timeline rail,
// bordered company card and narrative + achievements beside it.
export default function Experience({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="experience" className="border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <p className="mb-8 flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
          <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
          Experience
        </p>

        <div className="space-y-8">
          {items.map(function (job, index) {
            const end = job.current ? 'Present' : formatMonth(job.endDate);
            const dates = formatMonth(job.startDate) + (end ? ' – ' + end : '');
            const technologies = Array.isArray(job.technologies) ? job.technologies.filter(Boolean) : [];
            const highlights = Array.isArray(job.highlights) ? job.highlights.filter(Boolean) : [];
            const description = cleanPhrase(job.description);
            return (
              <article
                key={job.id}
                className="reveal grid grid-cols-1 gap-4 md:grid-cols-[128px_28px_minmax(0,280px)_minmax(0,1fr)] md:gap-x-5"
              >
                {/* Date */}
                <div className="md:pt-5">
                  <p className="font-mono text-[11px] text-acid">{dates}</p>
                  <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-600">0{index + 1}</p>
                </div>

                {/* Timeline rail */}
                <div className="relative hidden justify-center md:flex" aria-hidden="true">
                  <span
                    className={
                      'absolute left-1/2 w-px -translate-x-1/2 bg-white/10 ' +
                      (index === 0 ? 'top-5' : 'top-0') +
                      (index === items.length - 1 ? ' h-5' : ' bottom-[-2rem]')
                    }
                  />
                  <span className="relative mt-5 h-2.5 w-2.5 rounded-full bg-acid shadow-[0_0_0_4px_rgba(198,244,50,0.14)]" />
                </div>

                {/* Company card */}
                <div className="rounded-xl border border-white/[0.08] bg-[#101114] p-4 transition-colors duration-300 hover:border-acid/30">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-acid/20 bg-acid/[0.08] font-mono text-xs font-semibold text-acid">
                      {String(job.company || '?').trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold leading-snug tracking-tight text-white">{job.role}</h3>
                      <p className="mt-0.5 truncate text-xs text-lightgrey">{job.company}</p>
                    </div>
                  </div>
                  {(job.location || job.employmentType) && (
                    <p className="mt-3 flex flex-wrap gap-x-2 gap-y-1 border-t border-white/[0.06] pt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-neutral-500">
                      {job.employmentType && <span>{job.employmentType}</span>}
                      {job.employmentType && job.location && <span aria-hidden="true">·</span>}
                      {job.location && <span>{job.location}</span>}
                    </p>
                  )}
                </div>

                {/* Narrative */}
                <div className="md:pt-1">
                  {description && <p className="text-sm leading-7 text-lightgrey">{description}</p>}
                  {highlights.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {highlights.map(function (line, i) {
                        return (
                          <li key={i} className="flex gap-3 text-sm leading-6 text-neutral-300">
                            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-acid" aria-hidden="true" />
                            <span>{cleanPhrase(line)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {technologies.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {technologies.map(function (tech) {
                        return (
                          <span key={tech} className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 font-mono text-[9px] text-neutral-400">
                            {tech}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
