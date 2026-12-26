import { useEffect, useMemo, useState } from 'react';
import ProjectCard from './ProjectCard.jsx';
import { resolveOptimizedMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';

export const PRIMARY_SCOPES = ['AI/ML', 'Web Apps', 'Embedded Systems'];

function projectText(project) {
  const skills = Array.isArray(project?.skills) ? project.skills : [];
  const technologies = Array.isArray(project?.technologies) ? project.technologies : [];
  return [
    project?.category,
    project?.title,
    project?.description,
    project?.detailedDescription,
    project?.role,
    ...technologies,
    ...skills.map(function (skill) { return typeof skill === 'string' ? skill : skill && skill.name; }),
  ].filter(Boolean).join(' ');
}

export function detectProjectScope(project) {
  const category = String(project?.category || '').trim();
  if (category) {
    if (/(^|\W)(ai|ml|machine learning|artificial intelligence)($|\W)/i.test(category)) return 'AI/ML';
    if (/(embedded|iot|hardware|robotic|firmware|microcontroller)/i.test(category)) return 'Embedded Systems';
    if (/(web|full.?stack|software|application|app|frontend|backend)/i.test(category)) return 'Web Apps';
    return category;
  }

  const text = projectText(project);
  if (/\b(ai|ml|machine learning|deep learning|neural network|llm|nlp|computer vision|tensorflow|pytorch|keras|data science)\b/i.test(text)) return 'AI/ML';
  if (/\b(embedded|arduino|esp32|esp8266|raspberry pi|microcontroller|firmware|iot|rtos|fpga|robotic|sensor)\b/i.test(text)) return 'Embedded Systems';
  return 'Web Apps';
}

function DetailBlock({ label, children }) {
  return (
    <div>
      <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.2em] text-acid">{label}</p>
      {children}
    </div>
  );
}

function ProjectDetailsModal({ project, scope, onClose }) {
  useEffect(function () {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return function () {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  if (!project) return null;

  const skills = Array.isArray(project.skills) ? project.skills.filter(Boolean) : [];
  const technologies = Array.isArray(project.technologies) ? project.technologies.filter(Boolean) : [];
  const metrics = Array.isArray(project.metrics) ? project.metrics.filter(function (m) { return m && (m.label || m.value); }) : [];
  const keyFeatures = Array.isArray(project.keyFeatures) ? project.keyFeatures.filter(Boolean) : [];
  const challenges = Array.isArray(project.challenges) ? project.challenges.filter(Boolean) : [];
  const imageSrc = resolveOptimizedMediaUrl(project.imageUrl, 1200) || null;
  const description = String(project.description || '').replace(/\s+/g, ' ').trim();
  const detailed = String(project.detailedDescription || '').replace(/\s+/g, ' ').trim();
  const extraDescription = detailed && detailed !== description ? detailed : '';

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-details-title"
        className="animate-pop relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0F1013] shadow-soft"
        onClick={function (event) { event.stopPropagation(); }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0B0C0F]/95 px-5 py-3.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-acid">Project details</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-neutral-300 transition-colors hover:border-acid/40 hover:text-acid"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto">
          {imageSrc && (
            <div className="relative h-48 w-full overflow-hidden border-b border-white/[0.07] bg-surface-0 sm:h-60">
              <img
                src={imageSrc}
                alt={project.title}
                className="h-full w-full object-cover object-top"
                onError={function (event) { event.currentTarget.style.display = 'none'; }}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F1013] via-transparent to-black/10" />
            </div>
          )}

          <div className="space-y-6 p-5 sm:p-7">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {scope && (
                  <span className="rounded-md border border-acid/25 bg-acid/[0.08] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-acid">
                    {scope}
                  </span>
                )}
                {project.featured && (
                  <span className="rounded-md bg-acid px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-black">
                    Featured
                  </span>
                )}
                {project.status && (
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] text-neutral-400">
                    {project.status}
                  </span>
                )}
              </div>
              <h2 id="project-details-title" className="font-display text-2xl font-semibold leading-tight tracking-tight text-white sm:text-3xl">
                {project.title}
              </h2>
              {project.role && (
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">{project.role}</p>
              )}
            </div>

            {description && (
              <DetailBlock label="Overview">
                <p className="text-sm leading-7 text-lightgrey">{description}</p>
              </DetailBlock>
            )}

            {extraDescription && (
              <DetailBlock label="In depth">
                <p className="whitespace-pre-line text-sm leading-7 text-lightgrey">{extraDescription}</p>
              </DetailBlock>
            )}

            {metrics.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {metrics.map(function (metric, index) {
                  return (
                    <div key={(metric.label || 'metric') + '-' + index} className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                      <p className="font-mono text-base font-semibold text-white">{metric.value}</p>
                      <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-lightgrey">{metric.label}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {(project.problemStatement || project.technicalSolution || project.architecture) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {project.problemStatement && (
                  <DetailBlock label="Problem">
                    <p className="text-sm leading-7 text-lightgrey">{project.problemStatement}</p>
                  </DetailBlock>
                )}
                {project.technicalSolution && (
                  <DetailBlock label="Technical solution">
                    <p className="text-sm leading-7 text-lightgrey">{project.technicalSolution}</p>
                  </DetailBlock>
                )}
                {project.architecture && (
                  <div className="sm:col-span-2">
                    <DetailBlock label="Architecture">
                      <p className="text-sm leading-7 text-lightgrey">{project.architecture}</p>
                    </DetailBlock>
                  </div>
                )}
              </div>
            )}

            {keyFeatures.length > 0 && (
              <DetailBlock label="Key features">
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {keyFeatures.map(function (feature, index) {
                    return (
                      <li key={index} className="flex gap-2.5 text-sm leading-6 text-neutral-300">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-acid" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    );
                  })}
                </ul>
              </DetailBlock>
            )}

            {challenges.length > 0 && (
              <DetailBlock label="Challenges & learnings">
                <ul className="space-y-2">
                  {challenges.map(function (challenge, index) {
                    return (
                      <li key={index} className="flex gap-2.5 text-sm leading-6 text-neutral-300">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white/30" aria-hidden="true" />
                        <span>{challenge}</span>
                      </li>
                    );
                  })}
                </ul>
              </DetailBlock>
            )}

            {(skills.length > 0 || technologies.length > 0) && (
              <DetailBlock label="Skills & technologies">
                <div className="flex flex-wrap gap-1.5">
                  {(skills.length > 0 ? skills : technologies).map(function (skill, index) {
                    return (
                      <span key={(skill && skill.id) || index} className="rounded-md border border-white/[0.07] bg-white/[0.035] px-2.5 py-1 font-mono text-[10px] text-neutral-300">
                        {typeof skill === 'string' ? skill : skill.name}
                      </span>
                    );
                  })}
                  {skills.length > 0 && technologies.filter(function (tech) {
                    return !skills.some(function (skill) { return (typeof skill === 'string' ? skill : skill.name) === tech; });
                  }).map(function (tech, index) {
                    return (
                      <span key={'tech-' + index} className="rounded-md border border-white/[0.07] bg-white/[0.035] px-2.5 py-1 font-mono text-[10px] text-neutral-300">
                        {tech}
                      </span>
                    );
                  })}
                </div>
              </DetailBlock>
            )}

            {(project.liveUrl || project.githubUrl) && (
              <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.07] pt-5">
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={function () { trackEvent({ type: 'project_click', label: project.title + ' - Live demo (details)', projectId: project.id }); }}
                    className="inline-flex items-center gap-2 rounded-lg bg-acid px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-black transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#D4FF4D]"
                  >
                    View live project
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M7 17L17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </a>
                )}
                {project.githubUrl && (
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={function () { trackEvent({ type: 'click', label: project.title + ' - Source code (details)', projectId: project.id }); }}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-acid/40 hover:text-acid"
                  >
                    Source code
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Projects grid filtered by discipline/scope. `projects` is loaded once by PublicSite.
export default function Projects({ projects, settings }) {
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedId, setSelectedId] = useState(null);
  const list = Array.isArray(projects) ? projects : [];

  const scoped = useMemo(function () {
    const map = {};
    const extras = [];
    list.forEach(function (project) {
      const scope = detectProjectScope(project);
      map[project.id] = scope;
      if (PRIMARY_SCOPES.indexOf(scope) === -1 && extras.indexOf(scope) === -1) extras.push(scope);
    });
    return { map: map, extras: extras };
  }, [list]);

  const filterOptions = useMemo(function () {
    return ['All'].concat(PRIMARY_SCOPES, scoped.extras);
  }, [scoped.extras]);

  const counts = useMemo(function () {
    const result = { All: list.length };
    filterOptions.slice(1).forEach(function (scope) {
      result[scope] = list.filter(function (project) { return scoped.map[project.id] === scope; }).length;
    });
    return result;
  }, [list, filterOptions, scoped.map]);

  const filteredProjects = useMemo(function () {
    if (activeFilter === 'All') return list;
    return list.filter(function (project) { return scoped.map[project.id] === activeFilter; });
  }, [list, activeFilter, scoped.map]);

  const selectedProject = selectedId === null ? null : list.find(function (project) { return project.id === selectedId; }) || null;

  useEffect(function () {
    if (selectedProject) return;
    if (selectedId !== null) setSelectedId(null);
  }, [selectedProject, selectedId]);

  function openDetails(project) {
    setSelectedId(project.id);
    trackEvent({ type: 'project_click', label: project.title + ' - Details', projectId: project.id });
  }

  if (list.length === 0) return null;

  const featuredCount = list.filter(function (project) { return project.featured; }).length;
  const spotlightId = filteredProjects.find(function (project) { return project.featured; })?.id;
  const intro = settings?.projectsIntro || '';

  return (
    <section id="projects" className="relative border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
              <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
              Selected projects
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Projects by <span className="text-acid">discipline</span>
            </h2>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
              {String(list.length).padStart(2, '0')} projects · {String(featuredCount).padStart(2, '0')} featured
            </p>
            {intro && <p className="mt-3 max-w-2xl text-sm leading-7 text-lightgrey">{intro}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter projects by scope">
            {filterOptions.map(function (name) {
              const active = activeFilter === name;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={function () { setActiveFilter(name); }}
                  className={
                    'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-all duration-200 ' +
                    (active
                      ? 'border-acid bg-acid text-black shadow-[0_10px_20px_-14px_rgba(198,244,50,0.55)]'
                      : 'border-white/10 bg-white/[0.03] text-lightgrey hover:-translate-y-0.5 hover:border-acid/40 hover:text-acid')
                  }
                >
                  {name === 'All' ? 'All Projects' : name}
                  <span className={'rounded-full px-1.5 py-0.5 text-[8.5px] ' + (active ? 'bg-black/10 text-black/70' : 'bg-white/[0.06] text-neutral-500')}>
                    {counts[name] || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Projects */}
        <div>
          {filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-surface-1/60 px-6 py-16 text-center">
              <p className="font-display text-xl font-semibold text-white">No projects in this scope yet.</p>
              <p className="mt-3 text-sm text-lightgrey">No {activeFilter} projects are published right now. Try another discipline or view all projects.</p>
              <button
                type="button"
                onClick={function () { setActiveFilter('All'); }}
                className="btn-secondary btn-xs mt-5"
              >
                View all projects
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredProjects.map(function (project) {
                return (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    scope={scoped.map[project.id]}
                    spotlight={project.id === spotlightId}
                    onDetails={openDetails}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {selectedProject && (
        <ProjectDetailsModal
          project={selectedProject}
          scope={scoped.map[selectedProject.id]}
          onClose={function () { setSelectedId(null); }}
        />
      )}
    </section>
  );
}
