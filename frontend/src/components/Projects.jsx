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
    <section id="projects" className="border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
              <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
              Featured projects
            </p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
              {String(list.length).padStart(2, '0')} projects · {String(featuredCount).padStart(2, '0')} featured
            </p>
            {intro && <p className="mt-3 max-w-2xl text-sm leading-7 text-lightgrey">{intro}</p>}
          </div>

          {filterOptions.length > 1 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Filter projects by skill">
              {filterOptions.map(function (name) {
                const active = activeFilter === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={active}
                    onClick={function () { setActiveFilter(name); }}
                    className={
                      'relative pb-1 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors duration-200 ' +
                      (active ? 'text-acid' : 'text-neutral-500 hover:text-white')
                    }
                  >
                    {name === 'All' ? 'View all projects' : name}
                    {active && <span aria-hidden="true" className="absolute -bottom-0.5 left-0 h-px w-full bg-acid" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Projects */}
        <div>
          {filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-surface-1/60 px-6 py-16 text-center">
              <p className="font-display text-xl font-semibold text-white">No matching projects.</p>
              <p className="mt-3 text-sm text-lightgrey">No projects currently use the &ldquo;{activeFilter}&rdquo; skill.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
