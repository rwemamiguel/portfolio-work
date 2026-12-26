import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, API_URL } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';
import { formatMonth } from '../lib/format.js';
import { useAdminLive } from './AdminLive.jsx';
import LivePanel from './LivePanel.jsx';
import { OverviewSkeleton } from '../components/Skeleton.jsx';

function IconTile({ children, tint = 'indigo' }) {
  const color = {
    indigo: 'border-[#C6F432]/25 bg-[#C6F432]/[0.12] text-[#C6F432]',
    orange: 'border-amber-400/25 bg-amber-400/[0.1] text-amber-300',
    blue: 'border-sky-400/25 bg-sky-400/[0.1] text-sky-300',
    green: 'border-lime-400/25 bg-lime-400/[0.1] text-lime-300',
  }[tint];
  return (
    <span className={'grid h-9 w-9 shrink-0 place-items-center rounded-lg border ' + color} aria-hidden="true">
      {children}
    </span>
  );
}

function StatCard({ label, value, note, chip, chipTone = 'green', tint, icon, go, highlight, onNavigate, index }) {
  return (
    <button
      type="button"
      onClick={function () { if (onNavigate) onNavigate(go); }}
      style={{ animationDelay: (index * 45) + 'ms' }}
      className={
        'dash-anim dash-card group relative overflow-hidden rounded-xl border p-4 text-left sm:p-5 ' +
        (highlight
          ? 'border-[#C6F432]/40 bg-[#14170D]'
          : 'border-white/[0.07] bg-[#111216]')
      }
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#C6F432]/[0.12] blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative flex items-center justify-between gap-3">
        <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-lightgrey">{label}</p>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center gap-[2px] text-neutral-500" aria-hidden="true">
          <span className="h-1 w-1 rounded-full bg-current" />
          <span className="h-1 w-1 rounded-full bg-current" />
          <span className="h-1 w-1 rounded-full bg-current" />
        </span>
      </div>

      <div className="relative mt-4 flex items-center gap-3">
        <IconTile tint={tint}>{icon}</IconTile>
        <p className="font-display text-[2rem] font-semibold leading-none tracking-tight text-white">{value}</p>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center gap-2">
        {chip && (
          <span
            className={
              'inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] ' +
              (chipTone === 'amber'
                ? 'bg-amber-400/15 text-amber-300'
                : chipTone === 'blue'
                  ? 'bg-sky-400/15 text-sky-300'
                  : 'bg-lime-400/15 text-lime-300')
            }
          >
            {chip}
          </span>
        )}
        {note && <span className="font-mono text-[9.5px] text-neutral-500">{note}</span>}
      </div>

      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#C6F432] via-[#C6F432]/60 to-transparent" />
    </button>
  );
}

function AttentionPill({ label, value, go, tone, onNavigate }) {
  const colors = {
    amber: 'border-amber-400/30 bg-amber-400/[0.08] text-amber-200',
    blue: 'border-sky-400/30 bg-sky-400/[0.08] text-sky-200',
    green: 'border-lime-400/30 bg-lime-400/[0.08] text-lime-200',
    indigo: 'border-[#C6F432]/30 bg-[#C6F432]/[0.1] text-[#C6F432]',
  }[tone];
  return (
    <button
      type="button"
      onClick={function () { onNavigate(go); }}
      className={'inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] transition-all duration-200 hover:-translate-y-0.5 ' + colors}
    >
      <span>{label}</span>
      <span className="rounded-md bg-black/30 px-1.5 py-0.5 font-semibold text-white">{value}</span>
    </button>
  );
}

// Content overview: what is on the site right now, what is missing and what needs attention.
export default function OverviewPanel({ onNavigate, settings: settingsProp }) {
  const live = useAdminLive();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(function () {
    return Promise.all([
      api.resources.projects.listAll(),
      api.resources.skills.listAll(),
      api.resources.experience.listAll(),
      api.resources.posts.listAll(),
      api.resources.testimonials.listAll(),
      api.messages.list({ limit: 1 }),
      api.appointments.upcoming(5),
      api.chats.unreadCount(),
      api.notifications.unreadCount(),
      settingsProp ? Promise.resolve(settingsProp) : api.getSettings(),
    ]).then(function (results) {
      setData({
        projects: results[0] || [],
        skills: results[1] || [],
        experience: results[2] || [],
        posts: results[3] || [],
        testimonials: results[4] || [],
        inbox: results[5] || { unread: 0, total: 0 },
        upcoming: (results[6] && results[6].items) || [],
        unreadChats: Number(results[7] && results[7].unread) || 0,
        unreadNotifications: Number(results[8] && results[8].unread) || 0,
        settings: results[9] || {},
      });
      setError('');
    }).catch(function (err) {
      setError(err.message);
    });
  }, [settingsProp]);

  useEffect(function () { load(); }, [load]);

  // Refresh quietly while the dashboard stays open whenever live activity happens.
  const tick = (live ? live.inboxTick + live.chatTick + live.appointmentTick + live.notificationTick : 0);
  useEffect(function () {
    if (tick === 0) return undefined;
    const timer = window.setTimeout(function () { load(); }, 350);
    return function () { window.clearTimeout(timer); };
  }, [tick, load]);

  const skillSummary = useMemo(function () {
    const rows = data ? data.skills : [];
    const byCategory = {};
    rows.forEach(function (skill) {
      const category = skill.category || 'Other';
      byCategory[category] = (byCategory[category] || 0) + 1;
    });
    const top = Object.keys(byCategory)
      .map(function (name) { return { name: name, count: byCategory[name] }; })
      .sort(function (a, b) { return b.count - a.count; });
    return { top: top.slice(0, 4), areas: top.length };
  }, [data]);

  if (error && !data) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">
        <span>{error}</span>
        <button type="button" className="btn-secondary btn-xs" onClick={function () { load(); }}>Retry</button>
      </div>
    );
  }
  if (!data) return <OverviewSkeleton />;

  const unread = Number(data.inbox.unread) || 0;
  const published = data.posts.filter(function (p) { return p.published; }).length;
  const drafts = data.posts.length - published;
  const featured = data.projects.filter(function (p) { return p.featured; }).length;
  const currentRoles = data.experience.filter(function (job) { return job.current; }).length;
  const settings = data.settings || {};
  const resumeHref = resolveMediaUrl(settings.resumeUrl) || API_URL + '/api/resume';

  const statCards = [
    {
      label: 'Projects',
      value: data.projects.length,
      chip: featured > 0 ? featured + ' featured' : 'No featured',
      chipTone: 'green',
      tint: 'indigo',
      note: 'in the portfolio',
      go: 'projects',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      ),
    },
    {
      label: 'Skills',
      value: data.skills.length,
      chip: skillSummary.areas + (skillSummary.areas === 1 ? ' area' : ' areas'),
      chipTone: 'blue',
      tint: 'blue',
      note: 'catalogued',
      go: 'skills',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5" />
        </svg>
      ),
    },
    {
      label: 'Experience',
      value: data.experience.length,
      chip: currentRoles > 0 ? currentRoles + ' current' : 'History only',
      chipTone: 'green',
      tint: 'green',
      note: 'roles tracked',
      go: 'experience',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16" />
        </svg>
      ),
    },
    {
      label: 'Blog posts',
      value: published,
      chip: drafts > 0 ? drafts + (drafts === 1 ? ' draft' : ' drafts') : 'All published',
      chipTone: drafts > 0 ? 'amber' : 'green',
      tint: 'orange',
      note: 'of ' + data.posts.length + ' total',
      go: 'posts',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7" />
        </svg>
      ),
    },
  ];

  const checklist = [
    { done: data.projects.length > 0, text: 'Add a project', go: 'projects' },
    { done: data.projects.some(function (p) { return p.imageUrl; }), text: 'Give a project an image', go: 'projects' },
    { done: data.skills.length > 0, text: 'List your skills', go: 'skills' },
    { done: data.experience.length > 0, text: 'Add work experience', go: 'experience' },
    { done: published > 0, text: 'Publish a blog post', go: 'posts' },
    { done: data.testimonials.length > 0, text: 'Add a testimonial', go: 'testimonials' },
    { done: Boolean(settings.githubUrl || settings.githubUsername), text: 'Set your GitHub link (powers the GitHub section)', go: 'settings' },
    { done: Boolean(settings.calendarUrl), text: 'Set your Cal.com link (powers Book a call)', go: 'settings' },
    { done: Boolean(settings.email), text: 'Add a public contact email', go: 'settings' },
  ];
  const doneCount = checklist.filter(function (c) { return c.done; }).length;
  const donePct = Math.round((doneCount / checklist.length) * 100);
  const source = settings.resumeUrl ? 'Uploaded PDF' : 'Generated from your profile data';

  const boardProjects = data.projects.slice(0, 3);
  const boardPosts = data.posts.slice(0, 3);
  const boardSkills = [...data.skills]
    .sort(function (a, b) { return Number(b.proficiency || 0) - Number(a.proficiency || 0); })
    .slice(0, 3);
  const boardExperience = data.experience.slice(0, 3);

  const timeline = data.experience.slice(0, 5);
  const barColors = ['#C6F432', '#F59E0B', '#38BDF8', '#84CC16'];

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">
          <span>Could not refresh the overview — showing the last loaded data. {error}</span>
          <button type="button" className="btn-secondary btn-xs" onClick={function () { load(); }}>Retry</button>
        </div>
      )}
      <div className="dash-anim" style={{ animationDelay: '20ms' }}>
        <LivePanel />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(function (card, index) {
          return (
            <StatCard
              key={card.label}
              index={index + 1}
              label={card.label}
              value={card.value}
              note={card.note}
              chip={card.chip}
              chipTone={card.chipTone}
              tint={card.tint}
              icon={card.icon}
              go={card.go}
              onNavigate={onNavigate}
            />
          );
        })}
      </div>

      {/* Attention shortcuts */}
      <div className="dash-anim flex flex-wrap gap-2.5" style={{ animationDelay: '140ms' }}>
        <AttentionPill label="Unread messages" value={unread} go="inbox" tone={unread > 0 ? 'amber' : 'indigo'} onNavigate={onNavigate} />
        <AttentionPill label="Unread chats" value={data.unreadChats} go="chat" tone={data.unreadChats > 0 ? 'amber' : 'indigo'} onNavigate={onNavigate} />
        <AttentionPill label="Notifications" value={data.unreadNotifications} go="notifications" tone={data.unreadNotifications > 0 ? 'amber' : 'indigo'} onNavigate={onNavigate} />
        <AttentionPill label="Upcoming calls" value={data.upcoming.length} go="appointments" tone={data.upcoming.length > 0 ? 'green' : 'indigo'} onNavigate={onNavigate} />
        <AttentionPill label="Testimonials" value={data.testimonials.length} go="testimonials" tone="indigo" onNavigate={onNavigate} />
      </div>

      {/* Timeline + performance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Experience timeline */}
        <div className="dash-anim rounded-xl border border-white/[0.07] bg-[#111216] p-5 sm:p-6" style={{ animationDelay: '180ms' }}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Experience timeline</p>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Career history</h2>
            </div>
            <button
              type="button"
              onClick={function () { onNavigate('experience'); }}
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#C6F432] transition-colors hover:text-white"
            >
              View all
            </button>
          </div>

          {timeline.length === 0 ? (
            <button
              type="button"
              onClick={function () { onNavigate('experience'); }}
              className="w-full rounded-xl border border-dashed border-white/12 px-4 py-10 text-left font-mono text-[10px] text-lightgrey transition-colors hover:border-[#C6F432]/45 hover:text-white"
            >
              + Add your first work experience
            </button>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-full gap-4">
                {timeline.map(function (job, index) {
                  const start = formatMonth(job.startDate) || 'Start';
                  const end = job.current ? 'Present' : formatMonth(job.endDate) || '';
                  const color = barColors[index % barColors.length];
                  return (
                    <button
                      key={job.id}
                      type="button"
                      onClick={function () { onNavigate('experience'); }}
                      className="group relative min-w-[180px] flex-1 text-left"
                    >
                      <span className="block font-mono text-[10px] text-lightgrey">{start}{end ? ' – ' + end : ''}</span>
                      <span className="mt-2.5 flex items-center gap-2" aria-hidden="true">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color, boxShadow: '0 0 0 4px ' + color + '22' }} />
                        <span className="h-px flex-1 bg-white/[0.08]" />
                      </span>
                      <span className="mt-3 block rounded-xl border border-white/[0.08] bg-[#17191D] px-3.5 py-3 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#C6F432]/45">
                        <span className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-xs font-semibold text-white">{job.role}</span>
                          {job.current && <span className="shrink-0 rounded bg-lime-400/15 px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.08em] text-lime-300">Now</span>}
                        </span>
                        <span className="mt-1 block truncate font-mono text-[9.5px] uppercase tracking-[0.08em] text-lightgrey">{job.company}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Skills performance */}
        <div className="dash-anim rounded-xl border border-white/[0.07] bg-[#111216] p-5 sm:p-6" style={{ animationDelay: '220ms' }}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Skills performance</p>
            <button
              type="button"
              onClick={function () { onNavigate('skills'); }}
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#C6F432] transition-colors hover:text-white"
            >
              Manage
            </button>
          </div>

          <div className="flex items-end gap-3">
            <p className="font-display text-5xl font-semibold leading-none tracking-tight text-white">{data.skills.length}</p>
            <div className="pb-1">
              <p className="text-xs font-medium text-neutral-200">{data.skills.length === 1 ? 'Skill' : 'Skills'} overview</p>
              <p className="mt-0.5 font-mono text-[9.5px] text-lightgrey">across {skillSummary.areas} {skillSummary.areas === 1 ? 'area' : 'areas'}</p>
            </div>
          </div>

          {skillSummary.top.length === 0 ? (
            <button
              type="button"
              onClick={function () { onNavigate('skills'); }}
              className="mt-5 w-full rounded-xl border border-dashed border-white/12 px-4 py-8 text-left font-mono text-[10px] text-lightgrey transition-colors hover:border-[#C6F432]/45 hover:text-white"
            >
              + Add skills to see the breakdown
            </button>
          ) : (
            <div className="mt-6 flex items-end gap-2.5 sm:gap-3">
              {skillSummary.top.map(function (row, index) {
                const max = Math.max(1, ...skillSummary.top.map(function (r) { return r.count; }));
                const height = 22 + (row.count / max) * 62;
                return (
                  <button
                    key={row.name}
                    type="button"
                    onClick={function () { onNavigate('skills'); }}
                    className="group flex min-w-0 flex-1 flex-col items-center gap-2"
                    title={row.name + ': ' + row.count + (row.count === 1 ? ' skill' : ' skills')}
                  >
                    <span className="font-mono text-[9px] text-lightgrey">{row.count}</span>
                    <span className="flex h-[88px] w-full items-end justify-center">
                      <span
                        className="dash-bar w-full max-w-[44px] rounded-md transition-all duration-300 group-hover:brightness-125"
                        style={{ height: height + 'px', backgroundColor: barColors[index % barColors.length], animationDelay: (index * 80) + 'ms' }}
                      />
                    </span>
                    <span className="w-full truncate text-center font-mono text-[8.5px] uppercase tracking-[0.06em] text-neutral-400">{row.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Content board (4-column kanban snapshot) */}
      <div className="dash-anim rounded-xl border border-white/[0.07] bg-[#111216] p-5 sm:p-6" style={{ animationDelay: '260ms' }}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Content board</p>
            <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Portfolio snapshot</h2>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-lightgrey">Click a card to manage it</span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {/* Projects column */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0E11] p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C6F432]" aria-hidden="true" />
                Projects
                <span className="rounded-md bg-[#C6F432]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#C6F432]">{data.projects.length}</span>
              </p>
              <button type="button" onClick={function () { onNavigate('projects'); }} aria-label="Manage projects" className="grid h-6 w-6 place-items-center rounded-md border border-white/[0.08] text-lightgrey transition-colors hover:border-[#C6F432]/45 hover:text-white">
                +
              </button>
            </div>
            <div className="space-y-2">
              {boardProjects.length === 0 && (
                <button type="button" onClick={function () { onNavigate('projects'); }} className="w-full rounded-lg border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-[#C6F432]/45 hover:text-white">
                  + Add your first project
                </button>
              )}
              {boardProjects.map(function (project) {
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={function () { onNavigate('projects'); }}
                    className="dash-card group w-full rounded-lg border border-white/[0.07] bg-[#17191D] px-3.5 py-3 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-white">{project.title}</p>
                      {project.featured && <span className="shrink-0 rounded bg-lime-400/15 px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.06em] text-lime-300">Featured</span>}
                    </div>
                    {project.role && <p className="mt-1.5 truncate font-mono text-[9px] uppercase tracking-[0.1em] text-lightgrey">{project.role}</p>}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 font-mono text-[9px] text-neutral-500">
                      <span>{(project.skills || []).length} skills</span>
                      <span className="transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Blog column */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0E11] p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                Blog
                <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200">{published} live</span>
              </p>
              <button type="button" onClick={function () { onNavigate('posts'); }} aria-label="Manage blog posts" className="grid h-6 w-6 place-items-center rounded-md border border-white/[0.08] text-lightgrey transition-colors hover:border-[#C6F432]/45 hover:text-white">
                +
              </button>
            </div>
            <div className="space-y-2">
              {boardPosts.length === 0 && (
                <button type="button" onClick={function () { onNavigate('posts'); }} className="w-full rounded-lg border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-[#C6F432]/45 hover:text-white">
                  + Write a blog post
                </button>
              )}
              {boardPosts.map(function (post) {
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={function () { onNavigate('posts'); }}
                    className="dash-card group w-full rounded-lg border border-white/[0.07] bg-[#17191D] px-3.5 py-3 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-white">{post.title}</p>
                      <span className={'shrink-0 rounded px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.06em] ' + (post.published ? 'bg-lime-400/15 text-lime-300' : 'bg-amber-400/15 text-amber-300')}>
                        {post.published ? 'Live' : 'Draft'}
                      </span>
                    </div>
                    {post.slug && <p className="mt-1.5 truncate font-mono text-[9px] text-lightgrey">/{post.slug}</p>}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 font-mono text-[9px] text-neutral-500">
                      <span>{(post.tags || []).length} tags</span>
                      <span className="transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skills column */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0E11] p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
                Skills
                <span className="rounded-md bg-sky-400/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">{data.skills.length}</span>
              </p>
              <button type="button" onClick={function () { onNavigate('skills'); }} aria-label="Manage skills" className="grid h-6 w-6 place-items-center rounded-md border border-white/[0.08] text-lightgrey transition-colors hover:border-[#C6F432]/45 hover:text-white">
                +
              </button>
            </div>
            <div className="space-y-2">
              {boardSkills.length === 0 && (
                <button type="button" onClick={function () { onNavigate('skills'); }} className="w-full rounded-lg border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-[#C6F432]/45 hover:text-white">
                  + List your skills
                </button>
              )}
              {boardSkills.map(function (skill, index) {
                const pct = Math.min(100, Math.max(0, Number(skill.proficiency) || 0));
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={function () { onNavigate('skills'); }}
                    className="dash-card group w-full rounded-lg border border-white/[0.07] bg-[#17191D] px-3.5 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-white">{skill.name}</p>
                      <span className="shrink-0 font-mono text-[9px] text-lightgrey">{pct}%</span>
                    </div>
                    {skill.category && <p className="mt-1 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-neutral-500">{skill.category}</p>}
                    <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="dash-bar-x h-full rounded-full bg-gradient-to-r from-[#C6F432] to-[#C6F432]"
                        style={{ width: pct + '%', animationDelay: (index * 70) + 'ms' }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Experience column */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0E11] p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-400" aria-hidden="true" />
                Experience
                <span className="rounded-md bg-lime-400/15 px-1.5 py-0.5 text-[9px] font-semibold text-lime-200">{data.experience.length}</span>
              </p>
              <button type="button" onClick={function () { onNavigate('experience'); }} aria-label="Manage experience" className="grid h-6 w-6 place-items-center rounded-md border border-white/[0.08] text-lightgrey transition-colors hover:border-[#C6F432]/45 hover:text-white">
                +
              </button>
            </div>
            <div className="space-y-2">
              {boardExperience.length === 0 && (
                <button type="button" onClick={function () { onNavigate('experience'); }} className="w-full rounded-lg border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-[#C6F432]/45 hover:text-white">
                  + Add work experience
                </button>
              )}
              {boardExperience.map(function (job) {
                const start = formatMonth(job.startDate) || 'Start';
                const end = job.current ? 'Present' : formatMonth(job.endDate) || '';
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={function () { onNavigate('experience'); }}
                    className="dash-card group w-full rounded-lg border border-white/[0.07] bg-[#17191D] px-3.5 py-3 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-white">{job.role}</p>
                      {job.current && <span className="shrink-0 rounded bg-lime-400/15 px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.06em] text-lime-300">Current</span>}
                    </div>
                    <p className="mt-1.5 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-lightgrey">{job.company}</p>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 font-mono text-[9px] text-neutral-500">
                      <span className="truncate">{start}{end ? ' – ' + end : ''}</span>
                      <span className="transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Setup checklist */}
        <div className="dash-anim rounded-xl border border-white/[0.07] bg-[#111216] p-5 sm:p-6" style={{ animationDelay: '300ms' }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Setup checklist</p>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Finish your portfolio</h2>
            </div>
            <p className="font-mono text-[11px] text-[#C6F432]">{doneCount} / {checklist.length} done</p>
          </div>
          <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div className="dash-bar-x h-full rounded-full bg-gradient-to-r from-[#C6F432] to-[#C6F432] transition-all duration-500" style={{ width: donePct + '%' }} />
          </div>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {checklist.map(function (item) {
              return (
                <button
                  key={item.text}
                  type="button"
                  onClick={function () { onNavigate(item.go); }}
                  className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/[0.04]"
                >
                  <span className={'grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[10px] transition-colors ' + (item.done ? 'border-[#C6F432] bg-[#C6F432] text-black' : 'border-white/15 bg-white/[0.03] text-transparent')}>
                    &#10003;
                  </span>
                  <span className={item.done ? 'text-neutral-500 line-through' : 'text-whitish group-hover:text-white'}>{item.text}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          {data.upcoming.length > 0 && (
            <div className="dash-anim rounded-xl border border-white/[0.07] bg-[#111216] p-5 sm:p-6" style={{ animationDelay: '340ms' }}>
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Next appointments</p>
                  <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Timeline</h2>
                </div>
                <button type="button" onClick={function () { onNavigate('appointments'); }} className="font-mono text-[10px] text-[#C6F432] hover:text-white hover:underline">View all</button>
              </div>
              <ul className="relative space-y-3 border-l border-white/[0.08] pl-4">
                {data.upcoming.slice(0, 3).map(function (appointment) {
                  return (
                    <li key={appointment.id} className="relative rounded-lg border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 text-sm">
                      <span aria-hidden="true" className="absolute -left-[1.22rem] top-4 h-2 w-2 rounded-full border-2 border-[#111216] bg-[#C6F432]" />
                      <p className="truncate font-medium text-white">{appointment.eventTitle || 'Appointment'}</p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-lightgrey">
                        {new Date(appointment.startTime).toLocaleString()} · {appointment.attendeeName || appointment.attendeeEmail}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="dash-anim rounded-xl border border-white/[0.07] bg-[#111216] p-5 sm:p-6" style={{ animationDelay: '380ms' }}>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Resume</p>
            <p className="mt-3 text-sm font-medium text-white">{source}</p>
            <p className="mt-1 font-mono text-[10px] text-lightgrey">Public link: /api/resume</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={function () { onNavigate('resume'); }} className="btn-secondary btn-xs">Manage resume</button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <a href={resumeHref} target="_blank" rel="noreferrer" className="btn-secondary">Preview public resume</a>
        <a href="/" target="_blank" rel="noreferrer" className="btn-secondary">View live site &#8599;</a>
      </div>
    </div>
  );
}
