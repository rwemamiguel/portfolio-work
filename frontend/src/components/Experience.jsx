import SectionHeader from './SectionHeader.jsx';
import { formatMonth } from '../lib/format.js';

// Work experience timeline. Hidden by PublicSite until at least one entry exists.
export default function Experience({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="experience" className="border-t border-white/10">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeader number="02" label="Where I have worked" title="Experience" />

        <div className="relative space-y-4 border-l border-white/10 pl-5 sm:pl-8">
          {items.map(function (job, index) {
            const end = job.current ? 'Present' : formatMonth(job.endDate);
            const dates = formatMonth(job.startDate) + (end ? ' - ' + end : '');
            const technologies = Array.isArray(job.technologies) ? job.technologies.filter(Boolean) : [];
            const highlights = Array.isArray(job.highlights) ? job.highlights.filter(Boolean) : [];
            return (
              <article
                key={job.id}
                className="reveal card-hover relative grid gap-4 rounded-3xl border border-white/10 bg-surface-1/90 p-6 shadow-card backdrop-blur sm:p-7 md:grid-cols-[210px_minmax(0,1fr)] md:gap-10"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[1.625rem] top-8 h-3 w-3 rounded-full border-2 border-slate bg-white sm:-left-[2.375rem]"
                />
                <div className="flex flex-col gap-2">
                  <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200">
                    {dates}
                  </p>
                  {job.location && <p className="mt-1 font-mono text-[10px] text-lightgrey">{job.location}</p>}
                  {job.employmentType && <p className="font-mono text-[10px] text-lightgrey">{job.employmentType}</p>}
                  <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-600">Role / 0{index + 1}</span>
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-white">{job.role}</h3>
                  <p className="mt-1 font-mono text-xs font-medium text-neutral-300">{job.company}</p>
                  {job.description && <p className="mt-4 text-sm leading-7 text-lightgrey">{job.description}</p>}
                  {highlights.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {highlights.map(function (line, i) {
                        return (
                          <li key={i} className="flex gap-3 text-sm leading-6 text-lightgrey">
                            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white" aria-hidden="true" />
                            <span>{line}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {technologies.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-1.5">
                      {technologies.map(function (tech) {
                        return (
                          <span key={tech} className="chip">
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
