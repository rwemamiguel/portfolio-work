import { useCallback, useEffect, useState } from 'react';
import { api, API_URL } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';
import { useAdminLive } from './AdminLive.jsx';
import LivePanel from './LivePanel.jsx';
import { OverviewSkeleton } from '../components/Skeleton.jsx';

function StatCard({ label, value, note, go, highlight, onNavigate, index }) {
  return (
    <button
      type="button"
      onClick={function () { if (onNavigate) onNavigate(go); }}
      style={{ animationDelay: (index * 40) + 'ms' }}
      className={
        'dash-anim dash-card group relative overflow-hidden rounded-2xl border p-5 text-left backdrop-blur ' +
        (highlight ? 'border-white/40 bg-white/[0.07]' : 'border-white/10 bg-surface-1/90')
      }
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/[0.05] blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative flex items-start justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-lightgrey">{label}</p>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-lightgrey transition-colors duration-200 group-hover:bg-white group-hover:text-black" aria-hidden="true">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M7 17L17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <p className="relative mt-3 font-display text-3xl font-semibold tracking-tight text-white">{value}</p>
      {note && <p className="relative mt-1 font-mono text-[10px] text-lightgrey">{note}</p>}
      {highlight && <span aria-hidden="true" className="absolute bottom-0 left-0 h-[2px] w-full bg-gradient-to-r from-white/70 to-transparent" />}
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

  if (error && !data) return <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">{error}</p>;
  if (!data) return <OverviewSkeleton />;

  const unread = Number(data.inbox.unread) || 0;
  const published = data.posts.filter(function (p) { return p.published; }).length;
  const settings = data.settings || {};
  const resumeHref = resolveMediaUrl(settings.resumeUrl) || API_URL + '/api/resume';

  const cards = [
    { label: 'Projects', value: data.projects.length, go: 'projects' },
    { label: 'Skills', value: data.skills.length, go: 'skills' },
    { label: 'Experience', value: data.experience.length, go: 'experience' },
    { label: 'Blog posts', value: published + ' / ' + data.posts.length, note: 'published / total', go: 'posts' },
    { label: 'Testimonials', value: data.testimonials.length, go: 'testimonials' },
    { label: 'Unread messages', value: unread, go: 'inbox', highlight: unread > 0 },
    { label: 'Upcoming appointments', value: data.upcoming.length, go: 'appointments' },
    { label: 'Unread chats', value: data.unreadChats, go: 'chat', highlight: data.unreadChats > 0 },
    { label: 'Unread notifications', value: data.unreadNotifications, go: 'notifications', highlight: data.unreadNotifications > 0 },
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
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="dash-anim" style={{ animationDelay: '20ms' }}>
        <LivePanel />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        {cards.map(function (card, index) {
          return (
            <StatCard
              key={card.label}
              index={index + 1}
              label={card.label}
              value={card.value}
              note={card.note}
              go={card.go}
              highlight={card.highlight}
              onNavigate={onNavigate}
            />
          );
        })}
      </div>

      {/* Content board (kanban-style live snapshot) */}
      <div className="dash-anim panel overflow-hidden p-5 sm:p-6" style={{ animationDelay: '220ms' }}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Content board</p>
            <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-white">Live snapshot</h2>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-lightgrey">Click a card to manage it</span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Featured projects column */}
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3.5">
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-300">
                <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />Projects
              </p>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] text-lightgrey">{data.projects.length}</span>
            </div>
            <div className="space-y-2">
              {boardProjects.length === 0 && (
                <button type="button" onClick={function () { onNavigate('projects'); }} className="w-full rounded-xl border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-white/30 hover:text-white">
                  + Add your first project
                </button>
              )}
              {boardProjects.map(function (project) {
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={function () { onNavigate('projects'); }}
                    className="dash-card group w-full rounded-xl border border-white/10 bg-surface-1 px-3.5 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-white">{project.title}</p>
                      {project.featured && <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-black">Featured</span>}
                    </div>
                    {project.role && <p className="mt-1 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-lightgrey">{project.role}</p>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Blog column */}
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3.5">
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-300">
                <span className="h-1.5 w-1.5 rounded-full bg-white/60" aria-hidden="true" />Blog posts
              </p>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] text-lightgrey">{published} live</span>
            </div>
            <div className="space-y-2">
              {boardPosts.length === 0 && (
                <button type="button" onClick={function () { onNavigate('posts'); }} className="w-full rounded-xl border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-white/30 hover:text-white">
                  + Write a blog post
                </button>
              )}
              {boardPosts.map(function (post) {
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={function () { onNavigate('posts'); }}
                    className="dash-card group w-full rounded-xl border border-white/10 bg-surface-1 px-3.5 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-white">{post.title}</p>
                      <span className={'shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] ' + (post.published ? 'border-white/30 bg-white/[0.08] text-white' : 'border-white/10 text-lightgrey')}>
                        {post.published ? 'Live' : 'Draft'}
                      </span>
                    </div>
                    {post.slug && <p className="mt-1 truncate font-mono text-[9px] text-lightgrey">/{post.slug}</p>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skills column */}
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3.5">
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-300">
                <span className="h-1.5 w-1.5 rounded-full bg-white/40" aria-hidden="true" />Top skills
              </p>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] text-lightgrey">{data.skills.length}</span>
            </div>
            <div className="space-y-2">
              {boardSkills.length === 0 && (
                <button type="button" onClick={function () { onNavigate('skills'); }} className="w-full rounded-xl border border-dashed border-white/12 px-3 py-4 text-left font-mono text-[10px] text-lightgrey hover:border-white/30 hover:text-white">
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
                    className="dash-card group w-full rounded-xl border border-white/10 bg-surface-1 px-3.5 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-white">{skill.name}</p>
                      <span className="font-mono text-[9px] text-lightgrey">{pct}%</span>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="dash-bar h-full rounded-full bg-gradient-to-r from-neutral-400 to-white" style={{ width: pct + '%', animationDelay: (index * 70) + 'ms' }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Setup checklist */}
        <div className="dash-anim panel p-6" style={{ animationDelay: '280ms' }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Setup checklist</p>
              <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-white">Finish your portfolio</h2>
            </div>
            <p className="font-mono text-[11px] text-lightgrey">{doneCount} / {checklist.length} done</p>
          </div>
          <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="dash-bar h-full rounded-full bg-gradient-to-r from-neutral-400 to-white transition-all duration-500" style={{ width: donePct + '%' }} />
          </div>
          <div className="grid gap-1 sm:grid-cols-2">
            {checklist.map(function (item) {
              return (
                <button
                  key={item.text}
                  type="button"
                  onClick={function () { onNavigate(item.go); }}
                  className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/[0.05]"
                >
                  <span className={'grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[10px] transition-colors ' + (item.done ? 'border-white bg-white text-black' : 'border-white/15 bg-white/[0.03] text-transparent')}>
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
            <div className="dash-anim panel p-6" style={{ animationDelay: '320ms' }}>
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <p className="eyebrow">Next appointments</p>
                  <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-white">Timeline</h2>
                </div>
                <button type="button" onClick={function () { onNavigate('appointments'); }} className="font-mono text-[10px] text-neutral-300 hover:text-white hover:underline">View all</button>
              </div>
              <ul className="relative space-y-3 border-l border-white/10 pl-4">
                {data.upcoming.slice(0, 3).map(function (appointment) {
                  return (
                    <li key={appointment.id} className="relative rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm">
                      <span aria-hidden="true" className="absolute -left-[1.22rem] top-4 h-2 w-2 rounded-full border-2 border-surface-1 bg-white" />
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

          <div className="dash-anim panel p-6" style={{ animationDelay: '360ms' }}>
            <p className="eyebrow">Resume</p>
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
