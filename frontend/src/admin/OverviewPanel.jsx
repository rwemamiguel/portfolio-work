import { useCallback, useEffect, useState } from 'react';
import { api, API_URL } from '../api/client.js';
import { useAdminLive } from './AdminLive.jsx';
import LivePanel from './LivePanel.jsx';
import { OverviewSkeleton } from '../components/Skeleton.jsx';

function Card({ label, value, note, go, highlight, onNavigate }) {
  return (
    <button
      type="button"
      onClick={function () { if (onNavigate) onNavigate(go); }}
      className={
        'group rounded-2xl border bg-white/95 p-5 text-left shadow-card backdrop-blur transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-teal/40 hover:shadow-lift ' +
        (highlight ? 'border-teal/50 bg-mint-soft/40' : 'border-secondgrey/80')
      }
    >
      <p className="font-display text-3xl font-semibold tracking-tight text-whitish">{value}</p>
      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-lightgrey">{label}</p>
      {note && <p className="mt-1 font-mono text-[10px] text-lightgrey">{note}</p>}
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
  const resumeHref = settings.resumeUrl && /^https?:\/\//i.test(settings.resumeUrl)
    ? settings.resumeUrl
    : API_URL + '/api/resume';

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
  const source = settings.resumeUrl ? 'Uploaded PDF' : 'Generated from your profile data';

  return (
    <div className="space-y-6">
      <LivePanel />

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        {cards.map(function (card) {
          return (
            <Card
              key={card.label}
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

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="panel p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow">Setup checklist</p>
            <p className="font-mono text-[11px] text-lightgrey">{doneCount} / {checklist.length} done</p>
          </div>
          <div className="space-y-1">
            {checklist.map(function (item) {
              return (
                <button
                  key={item.text}
                  type="button"
                  onClick={function () { onNavigate(item.go); }}
                  className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-mint-soft/50"
                >
                  <span className={'grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[10px] transition-colors ' + (item.done ? 'border-teal bg-teal text-white' : 'border-secondgrey bg-white text-transparent')}>
                    &#10003;
                  </span>
                  <span className={item.done ? 'text-lightgrey line-through' : 'text-whitish group-hover:text-teal-deep'}>{item.text}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          {data.upcoming.length > 0 && (
            <div className="panel p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <p className="eyebrow">Next appointments</p>
                <button type="button" onClick={function () { onNavigate('appointments'); }} className="font-mono text-[10px] text-teal-deep hover:underline">View all</button>
              </div>
              <ul className="space-y-3">
                {data.upcoming.slice(0, 3).map(function (appointment) {
                  return (
                    <li key={appointment.id} className="rounded-xl border border-secondgrey/70 bg-surface-0/50 px-3.5 py-3 text-sm">
                      <p className="truncate font-medium text-whitish">{appointment.eventTitle || 'Appointment'}</p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-lightgrey">
                        {new Date(appointment.startTime).toLocaleString()} · {appointment.attendeeName || appointment.attendeeEmail}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="panel p-6">
            <p className="eyebrow">Resume</p>
            <p className="mt-3 text-sm font-medium text-whitish">{source}</p>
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
