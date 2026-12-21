import SectionHeader from './SectionHeader.jsx';
import { formatMonth } from '../lib/format.js';

// Work experience timeline. Hidden by PublicSite until at least one entry exists.
export default function Experience({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="experience" className="border-t border-secondgrey/70">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeader number="02" label="Where I have worked" title="Experience" />

        <div className="space-y-4">
          {items.map(function (job) {
            const end = job.current ? 'Present' : formatMonth(job.endDate);
            const dates = formatMonth(job.startDate) + (end ? ' - ' + end : '');
            const technologies = Array.isArray(job.technologies) ? job.technologies.filter(Boolean) : [];
            const highlights = Array.isArray(job.highlights) ? job.highlights.filter(Boolean) : [];
            return (
              <article
                key={job.id}
                className="reveal card-hover grid gap-4 rounded-3xl border border-secondgrey/80 bg-white/90 p-6 shadow-card backdrop-blur sm:p-7 md:grid-cols-[210px_minmax(0,1fr)] md:gap-10"
              >
                <div className="flex flex-col gap-2">
                  <p className="inline-flex w-fit items-center gap-2 rounded-full border border-teal/15 bg-mint-soft px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-teal-deep">
                    {dates}
                  </p>
                  {job.location && <p className="mt-1 font-mono text-[10px] text-lightgrey">{job.location}</p>}
                  {job.employmentType && <p className="font-mono text-[10px] text-lightgrey">{job.employmentType}</p>}
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-whitish">{job.role}</h3>
                  <p className="mt-1 font-mono text-xs font-medium text-teal">{job.company}</p>
                  {job.description && <p className="mt-4 text-sm leading-7 text-lightgrey">{job.description}</p>}
                  {highlights.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {highlights.map(function (line, index) {
                        return (
                          <li key={index} className="flex gap-3 text-sm leading-6 text-lightgrey">
                            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" />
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
