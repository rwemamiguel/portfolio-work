import { useEffect, useRef } from 'react';
import { resolveOptimizedMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';

function ExternalLinkIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="15 3 21 3 21 9" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="10" y1="14" x2="21" y2="3" strokeLinecap="round" />
    </svg>
  );
}

function GithubGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.8-1.3-1.8-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.7 1 .7 1.9v2.8c0 .3.2.7.8.6A11.3 11.3 0 0 0 12 .7Z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ProjectCard({ project, spotlight = false }) {
  const {
    title,
    description,
    role,
    liveUrl,
    githubUrl,
    imageUrl,
    featured,
  } = project;

  const cardRef = useRef(null);
  const trackedRef = useRef(false);

  // A unique project view per visitor session (the server also de-duplicates).
  useEffect(function () {
    if (trackedRef.current) return undefined;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !trackedRef.current) {
            trackedRef.current = true;
            trackEvent({ type: 'project_view', projectId: project.id, label: title });
            observer.disconnect();
          }
        });
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return function () { observer.disconnect(); };
  }, [project.id, title]);

  const skills = Array.isArray(project.skills) ? project.skills.filter(Boolean) : [];
  const impactMetrics = Array.isArray(project.metrics) ? project.metrics.filter(function (m) { return m && (m.label || m.value); }) : [];
  const visibleSkills = skills.slice(0, spotlight ? 6 : 4);

  const imageSrc = resolveOptimizedMediaUrl(imageUrl, 800) || null;

  return (
    <article
      ref={cardRef}
      className={
        'group card-hover relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-surface-1/95 shadow-card backdrop-blur motion-reduce:transition-none ' +
        (spotlight ? 'sm:col-span-2' : '')
      }
    >
      {/* IMAGE */}
      <div
        className={
          'relative w-full shrink-0 overflow-hidden border-b border-white/10 bg-gradient-to-br from-surface-2 to-surface-0 ' +
          (spotlight ? 'h-60 sm:h-72' : 'h-48 sm:h-52')
        }
      >
        {imageSrc ? (
          <>
            <img
              src={imageSrc}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover grayscale contrast-[1.05] transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transition-none"
              onError={function (event) { event.currentTarget.style.display = 'none'; }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-grid-soft">
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] font-mono text-xl text-white shadow-card" aria-hidden="true">
              &lt;/&gt;
            </span>
            <span className="mt-3 font-mono text-[9px] uppercase tracking-[0.25em] text-lightgrey">No preview</span>
          </div>
        )}

        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/20 bg-black/45 px-3 py-1.5 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-white">{spotlight ? 'Featured project' : 'Project'}</span>
        </div>

        {featured && (
          <span className="absolute right-4 top-4 rounded-full border border-white/20 bg-white px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-black shadow-card">
            Featured
          </span>
        )}

        <span className="absolute bottom-0 left-0 h-[3px] w-0 rounded-r-full bg-gradient-to-r from-neutral-400 to-white transition-all duration-500 group-hover:w-full" aria-hidden="true" />
      </div>

      {/* CONTENT */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold leading-tight tracking-tight text-white transition-colors duration-300 group-hover:text-neutral-200 sm:text-xl">
              {title}
            </h3>
            {role && <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400">{role}</p>}
          </div>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-lightgrey transition-all duration-300 group-hover:border-white/30 group-hover:bg-white group-hover:text-black" aria-hidden="true">
            <ArrowIcon />
          </span>
        </div>

        <p className={'mt-4 text-sm leading-6 text-lightgrey ' + (spotlight ? 'line-clamp-3' : 'line-clamp-2')}>{description}</p>

        {impactMetrics.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {impactMetrics.map(function (metric, index) {
              return (
                <div
                  key={(metric.label || 'metric') + '-' + index}
                  className="min-w-[7.5rem] flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                >
                  <p className="font-mono text-sm font-semibold text-white">{metric.value}</p>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-lightgrey">{metric.label}</p>
                </div>
              );
            })}
          </div>
        )}

        {visibleSkills.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {visibleSkills.map(function (skill, index) {
              return (
                <span key={(skill && skill.id) || index} className="chip">
                  {typeof skill === 'string' ? skill : skill.name}
                </span>
              );
            })}
            {skills.length > visibleSkills.length && (
              <span className="px-1 py-1 font-mono text-[10px] text-lightgrey">+{skills.length - visibleSkills.length}</span>
            )}
          </div>
        )}

        <div className="mt-auto flex items-center gap-2 border-t border-white/10 pt-5 font-mono text-[10px]">
          {liveUrl && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'View live ' + title + ' project'}
              onClick={function () { trackEvent({ type: 'project_click', label: title + ' - Live demo', projectId: project.id }); }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-neutral-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white hover:text-black"
            >
              <ExternalLinkIcon />
              <span>Live project</span>
            </a>
          )}

          {githubUrl && (
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'View source code for ' + title}
              onClick={function () { trackEvent({ type: 'click', label: title + ' - Source code', projectId: project.id }); }}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-transparent px-3 py-1.5 text-lightgrey transition-all duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:text-white"
            >
              <GithubGlyph />
              <span>Source</span>
            </a>
          )}

          {!liveUrl && !githubUrl && <span className="text-muted">No public links</span>}
        </div>
      </div>
    </article>
  );
}
