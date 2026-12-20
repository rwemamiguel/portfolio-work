import SectionHeader from './SectionHeader.jsx';
import { formatMonth } from '../lib/format.js';

// Work experience timeline. Hidden by PublicSite until at least one entry exists.
export default function Experience({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="experience" className="border-t border-secondgrey">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <SectionHeader number="02" label="Where I have worked" title="Experience" />

        <div className="border-t border-secondgrey">
          {items.map(function (job) {
            const end = job.current ? 'Present' : formatMonth(job.endDate);
            const dates = formatMonth(job.startDate) + (end ? ' - ' + end : '');
            const technologies = Array.isArray(job.technologies) ? job.technologies.filter(Boolean) : [];
            const highlights = Array.isArray(job.highlights) ? job.highlights.filter(Boolean) : [];
            return (
              <article key={job.id} className="grid gap-4 border-b border-secondgrey py-8 md:grid-cols-[200px_minmax(0,1fr)] md:gap-10">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-teal-deep">{dates}</p>
                  {job.location && <p className="mt-2 font-mono text-[10px] text-lightgrey">{job.location}</p>}
                  {job.employmentType && <p className="mt-1 font-mono text-[10px] text-lightgrey">{job.employmentType}</p>}
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold text-whitish">{job.role}</h3>
                  <p className="mt-1 font-mono text-xs text-teal">{job.company}</p>
                  {job.description && <p className="mt-4 text-sm leading-7 text-lightgrey">{job.description}</p>}
                  {highlights.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {highlights.map(function (line, index) {
                        return (
                          <li key={index} className="flex gap-3 text-sm leading-6 text-lightgrey">
                            <span className="mt-2.5 h-1 w-1 shrink-0 bg-teal" />
                            <span>{line}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {technologies.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {technologies.map(function (tech) {
                        return (
                          <span key={tech} className="border border-secondgrey bg-surface-1 px-2 py-1 font-mono text-[9px] text-lightgrey">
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
