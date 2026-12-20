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
      <section id="github" className="border-t border-secondgrey">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <SectionHeader number="05" label="Open source" title="On GitHub" />
          <p className="border border-dashed border-secondgrey bg-surface-1 px-6 py-8 text-sm text-lightgrey">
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
    <section id="github" className="border-t border-secondgrey">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <SectionHeader number="05" label="Open source" title="On GitHub" />

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="border border-secondgrey bg-surface-1">
            {data.repos.map(function (repo) {
              return (
                <a
                  key={repo.name}
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={function () { onRepoClick(repo); }}
                  className="flex items-start justify-between gap-4 border-b border-secondgrey px-5 py-4 transition-colors last:border-b-0 hover:bg-surface-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base text-whitish">{repo.name}</p>
                      {repo.featured && (
                        <span className="border border-teal/40 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-teal-deep">
                          Featured
                        </span>
                      )}
                    </div>
                    {repo.description && <p className="mt-1 truncate text-sm text-lightgrey">{repo.description}</p>}
                  </div>
                  <div className="shrink-0 text-right font-mono text-[10px] text-lightgrey">
                    {repo.language && <p className="text-teal-deep">{repo.language}</p>}
                    <p className="mt-1">{formatDate(repo.pushedAt)}</p>
                  </div>
                </a>
              );
            })}
          </div>

          <aside className="border border-secondgrey bg-surface-1 p-6">
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-lightgrey">Last 14 days</p>
            <p className="mt-2 font-display text-3xl font-semibold text-whitish">
              {totalPushes} <span className="text-sm font-normal text-lightgrey">push events</span>
            </p>
            <div className="mt-6 flex h-20 items-end gap-1">
              {activity.map(function (day) {
                const height = day.count === 0 ? 4 : 8 + (day.count / busiestDay) * 72;
                return (
                  <div
                    key={day.date}
                    title={day.date + ': ' + day.count}
                    style={{ height: height + 'px' }}
                    className={'flex-1 ' + (day.count === 0 ? 'bg-secondgrey' : 'bg-teal')}
                  />
                );
              })}
            </div>
            <a
              href={'https://github.com/' + data.username}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onProfileClick}
              className="mt-6 inline-block font-mono text-xs text-teal transition-colors hover:text-teal-deep"
            >
              github.com/{data.username} &rarr;
            </a>
          </aside>
        </div>
      </div>
    </section>
  );
}
