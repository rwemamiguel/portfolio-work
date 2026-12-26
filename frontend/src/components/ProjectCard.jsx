import { useEffect, useRef } from 'react';
import { resolveOptimizedMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';

function ExternalLinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="15 3 21 3 21 9" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="10" y1="14" x2="21" y2="3" strokeLinecap="round" />
    </svg>
  );
}

function GithubGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.4-1.3-1.8-1.3-1.8-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.8 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.4.2 2.5.1 2.8.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.7 1 .7 1.9v2.8c0 .3.2.7.8.6A11.3 11.3 0 0 0 12 .7Z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ProjectCard({ project, scope, spotlight = false, onDetails }) {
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
  const technologies = Array.isArray(project.technologies) ? project.technologies.filter(Boolean) : [];
  const visibleSkills = skills.slice(0, spotlight ? 4 : 3);
  const shortDescription = String(description || '').replace(/\s+/g, ' ').trim();

  const imageSrc = resolveOptimizedMediaUrl(imageUrl, 800) || null;

  return (
    <article
      ref={cardRef}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0F1013] shadow-card transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-acid/40 hover:shadow-lift motion-reduce:transition-none"
    >
      {/* IMAGE */}
      <div className="relative h-44 w-full shrink-0 overflow-hidden border-b border-white/[0.07] bg-gradient-to-br from-surface-2 to-surface-0">
        {imageSrc ? (
          <>
            <img
              src={imageSrc}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transition-none"
              onError={function (event) { event.currentTarget.style.display = 'none'; }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10" />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-grid-acid">
            <span className="grid h-12 w-12 place-items-center rounded-xl border border-acid/25 bg-acid/[0.08] font-mono text-base text-acid" aria-hidden="true">
              &lt;/&gt;
            </span>
            <span className="mt-2.5 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">No preview image</span>
          </div>
        )}

        {scope && (
          <span className="absolute left-3 top-3 rounded-md border border-white/10 bg-black/65 px-2.5 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.14em] text-acid backdrop-blur">
            {scope}
          </span>
        )}

        {featured && (
          <span className="absolute right-3 top-3 rounded-md bg-acid px-2.5 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.14em] text-black shadow-[0_8px_18px_-10px_rgba(198,244,50,0.7)]">
            Featured
          </span>
        )}

        <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-acid transition-all duration-500 group-hover:w-full" aria-hidden="true" />
      </div>

      {/* CONTENT */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold leading-tight tracking-tight text-white transition-colors duration-300 group-hover:text-acid">
          {title}
        </h3>
        {role && <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-500">{role}</p>}

        <p className="mt-3 line-clamp-2 text-sm leading-6 text-lightgrey">{shortDescription}</p>

        {(visibleSkills.length > 0 || technologies.length > 0) && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {(visibleSkills.length > 0 ? visibleSkills : technologies.slice(0, 3)).map(function (skill, index) {
              return (
                <span key={(skill && skill.id) || index} className="rounded-md border border-white/[0.07] bg-white/[0.035] px-2 py-1 font-mono text-[9px] text-neutral-400">
                  {typeof skill === 'string' ? skill : skill.name}
                </span>
              );
            })}
            {visibleSkills.length > 0 && skills.length > visibleSkills.length && (
              <span className="px-1 py-1 font-mono text-[9px] text-neutral-500">+{skills.length - visibleSkills.length}</span>
            )}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
          <button
            type="button"
            onClick={function () { if (onDetails) onDetails(project); }}
            className="group/details inline-flex items-center gap-2 rounded-lg border border-acid/35 bg-acid/[0.07] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-acid transition-all duration-200 hover:border-acid hover:bg-acid hover:text-black"
            aria-label={'View full details for ' + title}
          >
            Details
            <span className="transition-transform duration-200 group-hover/details:translate-x-0.5" aria-hidden="true">
              <ArrowIcon />
            </span>
          </button>

          <div className="flex items-center gap-1">
            {liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={'View live ' + title + ' project'}
                title="Live project"
                onClick={function () { trackEvent({ type: 'project_click', label: title + ' - Live demo', projectId: project.id }); }}
                className="grid h-8 w-8 place-items-center rounded-md border border-white/10 bg-white/[0.03] text-neutral-300 transition-colors hover:border-acid/40 hover:text-acid"
              >
                <ExternalLinkIcon />
              </a>
            )}
            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={'View source code for ' + title}
                title="Source code"
                onClick={function () { trackEvent({ type: 'click', label: title + ' - Source code', projectId: project.id }); }}
                className="grid h-8 w-8 place-items-center rounded-md border border-white/10 bg-white/[0.03] text-neutral-400 transition-colors hover:border-acid/40 hover:text-white"
              >
                <GithubGlyph />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
