import { useMemo, useState } from 'react';
import ProjectCard from './ProjectCard.jsx';

// Projects grid. `projects` is loaded once by PublicSite (which hides the section when empty).
export default function Projects({ projects, settings }) {
  const [activeFilter, setActiveFilter] = useState('All');
  const list = Array.isArray(projects) ? projects : [];

  const filterOptions = useMemo(function () {
    const names = [];
    list.forEach(function (project) {
      (project.skills || []).forEach(function (skill) {
        const name = skill && typeof skill === 'object' ? skill.name : '';
        if (name && !names.includes(name)) names.push(name);
      });
    });
    names.sort();
    return ['All'].concat(names);
  }, [list]);

  const filteredProjects = useMemo(function () {
    if (activeFilter === 'All') return list;
    return list.filter(function (project) {
      return (project.skills || []).some(function (skill) { return (skill && skill.name) === activeFilter; });
    });
  }, [list, activeFilter]);

  if (list.length === 0) return null;

  const featuredCount = list.filter(function (project) { return project.featured; }).length;
  const spotlightId = filteredProjects.find(function (project) { return project.featured; })?.id;
  const intro = settings?.projectsIntro || '';

  return (
    <section id="projects" className="border-t border-white/10">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        {/* Header */}
        <div className="grid items-end gap-10 lg:grid-cols-[1fr_320px]">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="inline-grid h-7 min-w-7 place-items-center rounded-full border border-white/15 bg-white/[0.05] px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white">
                03
              </span>
              <span className="h-px w-10 bg-gradient-to-r from-white/40 to-transparent" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Selected work</span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">Featured Projects</h2>
              <span className="chip">
                {list.length} {list.length === 1 ? 'project' : 'projects'}
              </span>
            </div>

            {intro && <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{intro}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-surface-1/90 px-4 py-5 shadow-card backdrop-blur">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">Featured</p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">{featuredCount}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-5 shadow-card backdrop-blur">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">Total</p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">{list.length}</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        {filterOptions.length > 1 && (
          <div className="mt-10 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-surface-1/70 p-3 shadow-card backdrop-blur">
            <span className="mr-1 px-2 font-mono text-[9px] uppercase tracking-[0.2em] text-lightgrey">Filter</span>
            {filterOptions.map(function (name) {
              const active = activeFilter === name;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={function () { setActiveFilter(name); }}
                  className={
                    'rounded-full border px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-all duration-200 ' +
                    (active
                      ? 'border-white bg-white text-black shadow-[0_10px_20px_-14px_rgba(255,255,255,0.5)]'
                      : 'border-white/10 bg-transparent text-lightgrey hover:-translate-y-0.5 hover:border-white/30 hover:text-white')
                  }
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        {/* Projects */}
        <div className="mt-8">
          {filteredProjects.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-surface-1/60 px-6 py-16 text-center">
              <p className="font-display text-xl font-semibold text-white">No matching projects.</p>
              <p className="mt-3 text-sm text-lightgrey">No projects currently use the &ldquo;{activeFilter}&rdquo; skill.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProjects.map(function (project) {
                return <ProjectCard key={project.id} project={project} spotlight={project.id === spotlightId} />;
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
