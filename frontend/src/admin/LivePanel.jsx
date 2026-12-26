import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAdminLive } from './AdminLive.jsx';
import { LiveSummarySkeleton } from '../components/Skeleton.jsx';

const CLICK_TYPES = ['click', 'external_click', 'github_click', 'resume_download', 'booking_click', 'project_click'];

function Card({ title, children, className = '' }) {
  return (
    <div className={'rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-5 shadow-card backdrop-blur ' + className}>
      <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-lightgrey">{title}</p>
      {children}
    </div>
  );
}

function RankList({ items, empty }) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return <p className="font-mono text-xs text-lightgrey">{empty}</p>;
  const max = Math.max(1, ...list.map(function (item) { return Number(item.count) || 0; }));
  return (
    <div className="space-y-3">
      {list.map(function (item) {
        return (
          <div key={item.label}>
            <div className="flex justify-between gap-3 text-xs">
              <span className="truncate text-whitish">{item.label}</span>
              <span className="shrink-0 font-mono text-lightgrey">{item.count}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mint-soft/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-deep to-teal"
                style={{ width: Math.max(3, ((Number(item.count) || 0) / max) * 100) + '%' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Real-time numbers (Socket.IO) on top, totals aggregated from the database underneath.
// `range` is shown honestly in the card labels - every number comes straight from the API.
export default function LivePanel() {
  const { connected, live, clicks, alerts, enableAlerts } = useAdminLive();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(function () {
    let active = true;
    function load() {
      // No from/to = the last 30 days (UTC days, see backend analytics route).
      api.analyticsSummary()
        .then(function (data) { if (active) { setSummary(data); setError(''); } })
        .catch(function (err) { if (active) setError(err.message); });
    }
    load();
    const timer = window.setInterval(load, 60000);
    return function () { active = false; window.clearInterval(timer); };
  }, []);

  const pages = Object.keys(live.pages || {})
    .map(function (path) { return { label: path, count: live.pages[path] }; })
    .sort(function (a, b) { return b.count - a.count; });

  const overview = summary && summary.overview;
  const series = (summary && Array.isArray(summary.series) ? summary.series : []).slice(-14);
  const busiest = Math.max(1, ...series.map(function (day) { return Number(day.pageviews) || 0; }));
  const clicksInRange = summary
    ? (summary.eventTypes || []).reduce(function (sum, entry) {
        return CLICK_TYPES.indexOf(entry.label) !== -1 ? sum + (Number(entry.count) || 0) : sum;
      }, 0)
    : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl border border-teal/15 bg-gradient-to-br from-mint-soft/90 to-surface-1 p-5 shadow-card">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-teal/10 blur-2xl" />
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">
            <span className="relative flex h-2 w-2">
              {connected && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />}
              <span className={'relative inline-flex h-2 w-2 rounded-full ' + (connected ? 'bg-teal' : 'bg-muted')} />
            </span>
            {connected ? 'Live - online right now' : 'Reconnecting...'}
          </p>
          <p className="mt-3 font-display text-5xl font-semibold tracking-tight text-whitish" data-testid="online-now">{live.online}</p>
          <p className="mt-1.5 font-mono text-[11px] text-lightgrey">{live.online === 1 ? 'visitor' : 'visitors'} on the site right now</p>
        </div>
        <div className="rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-5 shadow-card backdrop-blur">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lightgrey">Page views (last 30 days)</p>
          {overview ? (
            <p className="mt-3 font-display text-4xl font-semibold tracking-tight text-whitish">
              {Number(overview.pageviews).toLocaleString()}
            </p>
          ) : (
            <span className="skeleton mt-4 block h-9 w-28 rounded-xl" aria-hidden="true" />
          )}
        </div>
        <div className="rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-5 shadow-card backdrop-blur">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lightgrey">Link clicks (last 30 days)</p>
          {summary ? (
            <p className="mt-3 font-display text-4xl font-semibold tracking-tight text-whitish">
              {Number(clicksInRange).toLocaleString()}
            </p>
          ) : (
            <span className="skeleton mt-4 block h-9 w-28 rounded-xl" aria-hidden="true" />
          )}
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">Analytics unavailable: {error}</p>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Being viewed right now">
          <RankList items={pages} empty={connected ? 'Nobody is on the public site at the moment.' : 'Waiting for the live connection...'} />
        </Card>
        <Card title="Live click feed">
          {clicks.length === 0 ? (
            <p className="font-mono text-xs leading-5 text-lightgrey">Clicks on project links, GitHub links and the resume appear here as they happen.</p>
          ) : (
            <div className="space-y-2.5">
              {clicks.map(function (click, index) {
                return (
                  <div key={click.at + '-' + index} className="flex justify-between gap-3 rounded-lg bg-surface-0/60 px-3 py-2 text-xs">
                    <span className="truncate text-whitish">{click.label}</span>
                    <span className="shrink-0 font-mono text-lightgrey">
                      {new Date(click.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {!summary && !error && <LiveSummarySkeleton />}

      {summary && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <Card title={'Page views, last ' + series.length + ' days'}>
            {series.length === 0 ? (
              <p className="font-mono text-xs text-lightgrey">No days in this range.</p>
            ) : (
              <div className="flex h-24 items-end gap-1.5">
                {series.map(function (day) {
                  const views = Number(day.pageviews) || 0;
                  return (
                    <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={day.date + ': ' + views + ' page views'}>
                      <div
                        className={'w-full rounded-full ' + (views === 0 ? 'bg-mint' : 'bg-gradient-to-t from-teal-deep to-teal')}
                        style={{ height: (views === 0 ? 3 : 8 + (views / busiest) * 76) + 'px' }}
                      />
                      <span className="font-mono text-[8px] text-lightgrey">{day.date.slice(8)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
          <Card title="Top pages"><RankList items={summary.topPages} empty="No page views in the last 30 days yet." /></Card>
          <Card title="Top clicked links"><RankList items={summary.topClicks} empty="No clicks in the last 30 days yet." /></Card>
        </div>
      )}

      {alerts === 'default' && (
        <button type="button" onClick={enableAlerts} className="btn-secondary">
          Enable desktop alerts for new messages
        </button>
      )}
    </div>
  );
}
