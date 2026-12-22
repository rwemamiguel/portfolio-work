import SectionHeader from './SectionHeader.jsx';
import { formatDate } from '../lib/format.js';
import { trackEvent } from '../lib/track.js';

/**
 * Latest repositories + a 14-day push-activity strip, fetched from GitHub by the backend.
 * `github` is { state: 'ready' | 'error', data }. Shows an honest unavailable notice when
 * GitHub could not be reached, and renders nothing when no username is configured.
 */
export default function GithubSection({ github }) {
  const state = github?.state;
  const data = github?.data;

  if (state === 'error') {
    return (
      <section id="github" className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <SectionHeader number="05" label="Open source" title="On GitHub" />
          <p className="rounded-2xl border border-dashed border-white/15 bg-surface-1/70 px-6 py-8 text-sm text-lightgrey">
            GitHub activity is unavailable right now. Please try again shortly.
          </p>
        </div>
      </section>
    );
  }

  if (!data || !data.username || !Array.isArray(data.repos) || data.repos.length === 0) return null;

  const activity = Array.isArray(data.activity) ? data.activity : [];
  const busiestDay = Math.max(1, ...activity.map(function (day) { return day.count; }));
  const totalPushes = activity.reduce(function (sum, day) { return sum + day.count; }, 0);

  function onRepoClick(repo) {
    trackEvent({ type: 'github_click', label: 'GitHub repo: ' + repo.name });
  }
  function onProfileClick() {
    trackEvent({ type: 'github_click', label: 'GitHub profile: ' + data.username });
  }

  return (
    <section id="github" className="border-t border-white/10">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeader number="05" label="Open source" title="On GitHub" />

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="reveal overflow-hidden rounded-3xl border border-white/10 bg-surface-1/95 shadow-card backdrop-blur">
            {data.repos.map(function (repo) {
              return (
                <a
                  key={repo.name}
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={function () { onRepoClick(repo); }}
                  className="group flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 transition-colors duration-200 last:border-b-0 hover:bg-white/[0.035] sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base font-semibold tracking-tight text-white transition-colors group-hover:text-neutral-300">{repo.name}</p>
                      {repo.featured && (
                        <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-neutral-200">
                          Featured
                        </span>
                      )}
                    </div>
                    {repo.description && <p className="mt-1 truncate text-sm text-lightgrey">{repo.description}</p>}
                  </div>
                  <div className="shrink-0 text-right font-mono text-[10px] text-lightgrey">
                    {repo.language && <p className="font-medium text-neutral-200">{repo.language}</p>}
                    <p className="mt-1">{formatDate(repo.pushedAt)}</p>
                  </div>
                </a>
              );
            })}
          </div>

          <aside className="reveal rounded-3xl border border-white/10 bg-white/[0.035] p-6 shadow-card backdrop-blur">
            <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-lightgrey">Last 14 days</p>
            <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
              {totalPushes} <span className="text-sm font-normal text-lightgrey">push events</span>
            </p>
            <div className="mt-6 flex h-20 items-end gap-1.5 rounded-2xl border border-white/10 bg-black/30 px-3 py-3">
              {activity.map(function (day) {
                const height = day.count === 0 ? 4 : 8 + (day.count / busiestDay) * 72;
                return (
                  <div
                    key={day.date}
                    title={day.date + ': ' + day.count}
                    style={{ height: height + 'px' }}
                    className={'flex-1 rounded-full ' + (day.count === 0 ? 'bg-white/10' : 'bg-gradient-to-t from-neutral-500 to-white')}
                  />
                );
              })}
            </div>
            <a
              href={'https://github.com/' + data.username}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onProfileClick}
              className="mt-6 inline-block rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 font-mono text-xs font-medium text-neutral-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white hover:text-black"
            >
              github.com/{data.username} &rarr;
            </a>
          </aside>
        </div>
      </div>
    </section>
  );
}
