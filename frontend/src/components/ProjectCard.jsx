import { useEffect, useRef } from 'react';
import { API_URL } from '../api/client.js';
import { optimizeImage } from '../lib/images.js';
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

  const imageSrc = imageUrl
    ? (/^https?:\/\//i.test(imageUrl)
        ? optimizeImage(imageUrl, 800)
        : API_URL + (imageUrl.charAt(0) === '/' ? imageUrl : '/' + imageUrl))
    : null;

  return (
    <article
      ref={cardRef}
      className={
        'group relative overflow-hidden border border-secondgrey bg-surface-1 transition-all duration-500 ease-out hover:-translate-y-1 hover:border-teal/40 hover:shadow-soft motion-reduce:transition-none ' +
        (spotlight ? 'sm:col-span-2' : '')
      }
    >
      {/* IMAGE */}
      <div
        className={
          'relative w-full overflow-hidden border-b border-secondgrey bg-surface-0 ' +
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
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transition-none"
              onError={function (event) { event.currentTarget.style.display = 'none'; }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/45 via-ink/5 to-transparent" />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center">
            <span className="font-mono text-3xl text-muted" aria-hidden="true">{'</>'}</span>
            <span className="mt-2 font-mono text-[9px] uppercase tracking-[0.25em] text-muted">No preview</span>
          </div>
        )}

        <div className="absolute left-4 top-4 flex items-center gap-2">
          <span className="h-1.5 w-1.5 bg-teal" />
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white">{spotlight ? 'Featured project' : 'Project'}</span>
        </div>

        {featured && (
          <span className="absolute right-4 top-4 border border-teal/40 bg-white/90 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-teal-deep backdrop-blur-sm">
            Featured
          </span>
        )}

        <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-teal transition-all duration-500 group-hover:w-full" />
      </div>

      {/* CONTENT */}
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold leading-tight text-whitish transition-colors duration-300 group-hover:text-teal-deep sm:text-xl">
              {title}
            </h3>
            {role && <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-teal-deep">{role}</p>}
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-secondgrey text-muted transition-all duration-300 group-hover:border-teal/50 group-hover:text-teal" aria-hidden="true">
            <ArrowIcon />
          </span>
        </div>

        <p className={'mt-4 text-sm leading-6 text-lightgrey ' + (spotlight ? 'line-clamp-3' : 'line-clamp-2')}>{description}</p>

        {impactMetrics.length > 0 && (
          <div className="mt-5 grid grid-cols-2 border-y border-secondgrey sm:flex sm:flex-wrap">
            {impactMetrics.map(function (metric, index) {
              return (
                <div
                  key={(metric.label || 'metric') + '-' + index}
                  className="border-b border-secondgrey px-3 py-3 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"
                >
                  <p className="font-mono text-sm font-semibold text-teal-deep">{metric.value}</p>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-lightgrey">{metric.label}</p>
                </div>
              );
            })}
          </div>
        )}

        {visibleSkills.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {visibleSkills.map(function (skill, index) {
              return (
                <span
                  key={(skill && skill.id) || index}
                  className="border border-secondgrey bg-surface-0 px-2 py-1.5 font-mono text-[9px] text-teal-deep"
                >
                  {typeof skill === 'string' ? skill : skill.name}
                </span>
              );
            })}
            {skills.length > visibleSkills.length && (
              <span className="px-1 py-1.5 font-mono text-[9px] text-lightgrey">+{skills.length - visibleSkills.length}</span>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center gap-5 border-t border-secondgrey pt-4 font-mono text-[10px]">
          {liveUrl && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'View live ' + title + ' project'}
              onClick={function () { trackEvent({ type: 'project_click', label: title + ' - Live demo', projectId: project.id }); }}
              className="inline-flex items-center gap-2 text-whitish transition-colors hover:text-teal"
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
              className="inline-flex items-center gap-2 text-lightgrey transition-colors hover:text-whitish"
            >
              <GithubGlyph />
              <span>Source</span>
            </a>
          )}

          {!liveUrl && !githubUrl && <span className="text-muted">No public links</span>}
        </div>
      </div>

      <span className="pointer-events-none absolute right-0 top-0 h-7 w-7 border-r border-t border-teal/0 transition-colors duration-300 group-hover:border-teal/50" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-7 w-7 border-b border-l border-teal/0 transition-colors duration-300 group-hover:border-teal/50" />
    </article>
  );
}
