import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client.js';
import { toDateInput } from '../lib/format.js';
import { useAdminLive } from './AdminLive.jsx';

const DAY_MS = 24 * 60 * 60 * 1000;

const PRESETS = [
  { key: 'today', label: 'Today', days: 0 },
  { key: '7', label: 'Last 7 days', days: 6 },
  { key: '30', label: 'Last 30 days', days: 29 },
  { key: '90', label: 'Last 90 days', days: 89 },
];

const CHART_COLORS = {
  pageviews: '#0D9488',
  events: '#115E59',
  uniqueVisitors: '#D97706',
  sessions: '#94A3B8',
  contactSubmits: '#16A34A',
  resumeDownloads: '#0D9488',
  bookings: '#115E59',
};

function presetRange(days) {
  const to = new Date();
  const from = new Date(Date.now() - days * DAY_MS);
  return { from: toDateInput(from), to: toDateInput(to) };
}

function Stat({ label, value, note }) {
  return (
    <div className="border border-secondgrey bg-white p-4">
      <p className="font-display text-2xl font-semibold text-whitish">{value}</p>
      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.15em] text-lightgrey">{label}</p>
      {note && <p className="mt-1 font-mono text-[9px] leading-4 text-muted">{note}</p>}
    </div>
  );
}

function Card({ title, caption, children, className = '' }) {
  return (
    <div className={'border border-secondgrey bg-white p-5 ' + className}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lightgrey">{title}</p>
        {caption && <p className="font-mono text-[9px] text-muted">{caption}</p>}
      </div>
      {children}
    </div>
  );
}

function RankList({ items, empty }) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return <p className="font-mono text-xs leading-5 text-lightgrey">{empty}</p>;
  const max = Math.max(1, ...list.map(function (item) { return Number(item.count) || 0; }));
  return (
    <div className="space-y-2.5">
      {list.map(function (item, index) {
        const count = Number(item.count) || 0;
        return (
          <div key={(item.label || 'row') + '-' + index}>
            <div className="flex justify-between gap-3 text-xs">
              <span className="truncate text-whitish" title={item.label}>{item.label}</span>
              <span className="shrink-0 font-mono text-lightgrey">{count.toLocaleString()}</span>
            </div>
            <div className="mt-1 h-1 bg-mint">
              <div className="h-1 bg-teal" style={{ width: Math.max(2, (count / max) * 100) + '%' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const CHART_TOOLTIP = {
  contentStyle: {
    fontSize: 12,
    border: '1px solid #E2E8F0',
    borderRadius: 0,
    boxShadow: '0 10px 30px rgba(36, 50, 71, 0.08)',
  },
  labelStyle: { fontSize: 11, color: '#243247', fontFamily: 'JetBrains Mono, monospace' },
};

// Visitor analytics. Every number comes from /api/analytics/summary (MongoDB aggregation
// pipelines over real events) plus the live Socket.IO presence snapshot. Nothing is mocked:
// days with no activity are real zeros, and a failed request shows an error instead of data.
export default function AnalyticsPanel() {
  const live = useAdminLive();
  const initial = useMemo(function () { return presetRange(29); }, []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [preset, setPreset] = useState('30');

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const requestRef = useRef(0);
  const mountedRef = useRef(true);

  const load = useCallback(function (silent) {
    const requestId = ++requestRef.current;
    if (silent) setRefreshing(true);
    return api.analyticsSummary({ from: from, to: to })
      .then(function (data) {
        if (requestId !== requestRef.current || !mountedRef.current) return;
        setSummary(data);
        setError('');
      })
      .catch(function (err) {
        if (requestId !== requestRef.current || !mountedRef.current) return;
        setError(err.message);
      })
      .finally(function () {
        if (requestId !== requestRef.current || !mountedRef.current) return;
        setLoading(false);
        setRefreshing(false);
      });
  }, [from, to]);

  useEffect(function () {
    mountedRef.current = true;
    setLoading(true);
    load(false);
    return function () { mountedRef.current = false; };
  }, [load]);

  // Refresh silently once a minute so the latest real events show up without pressing anything.
  useEffect(function () {
    const timer = window.setInterval(function () { load(true); }, 60000);
    return function () { window.clearInterval(timer); };
  }, [load]);

  function applyPreset(option) {
    const range = presetRange(option.days);
    setPreset(option.key);
    setFrom(range.from);
    setTo(range.to);
  }

  function changeFrom(value) {
    setPreset('');
    setFrom(value);
  }

  function changeTo(value) {
    setPreset('');
    setTo(value);
  }

  const overview = summary && summary.overview ? summary.overview : null;
  const range = summary && summary.range ? summary.range : null;
  const timezone = range && range.timezone ? range.timezone : 'UTC';

  const chartData = useMemo(function () {
    const series = summary && Array.isArray(summary.series) ? summary.series : [];
    return series.map(function (day) {
      return { ...day, label: String(day.date || '').slice(5) };
    });
  }, [summary]);

  const livePages = Object.keys((live && live.pages) || {})
    .map(function (path) { return { label: path, count: Number(live.pages[path]) || 0 }; })
    .sort(function (a, b) { return b.count - a.count; });

  const topProjects = (summary && summary.topProjects ? summary.topProjects : []).map(function (item) {
    return { label: item.title || 'Project', count: Number(item.views) || 0 };
  });
  const topPosts = (summary && summary.topPosts ? summary.topPosts : []).map(function (item) {
    return { label: item.title || 'Post', count: Number(item.views) || 0 };
  });

  const number = function (value) {
    return Number(value || 0).toLocaleString();
  };

  const hasSeries = chartData.length > 0;
  const singlePoint = chartData.length === 1;

  return (
    <div className="space-y-5">
      {/* Range controls */}
      <div className="flex flex-wrap items-end gap-3 border border-secondgrey bg-white p-4">
        <div>
          <label className="label" htmlFor="analytics-from">From</label>
          <input id="analytics-from" type="date" className="input-sm" value={from} max={to || undefined} onChange={function (e) { changeFrom(e.target.value); }} />
        </div>
        <div>
          <label className="label" htmlFor="analytics-to">To</label>
          <input id="analytics-to" type="date" className="input-sm" value={to} min={from || undefined} onChange={function (e) { changeTo(e.target.value); }} />
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Date range presets">
          {PRESETS.map(function (option) {
            const active = preset === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={active}
                onClick={function () { applyPreset(option); }}
                className={'border px-3 py-1.5 font-mono text-[11px] transition-colors ' + (active ? 'border-teal bg-teal text-white' : 'border-secondgrey bg-white text-lightgrey hover:border-teal/50 hover:text-whitish')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn-secondary ml-auto" disabled={refreshing || loading} onClick={function () { load(true); }}>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <p role="alert" className="border border-error/30 bg-error/5 px-4 py-3 font-mono text-xs text-error">
          {error}
        </p>
      )}

      {/* Realtime presence (not affected by the date range) */}
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="border border-teal/30 bg-mint-soft p-5">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">
            <span className="relative flex h-2 w-2">
              {live && live.connected && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />}
              <span className={'relative inline-flex h-2 w-2 rounded-full ' + (live && live.connected ? 'bg-teal' : 'bg-muted')} />
            </span>
            {live && live.connected ? 'Live right now' : 'Realtime reconnecting...'}
          </p>
          <p className="mt-3 font-display text-5xl font-semibold text-whitish">{live ? live.live.online : (summary && summary.live ? summary.live.online : 0)}</p>
          <p className="mt-1 font-mono text-[11px] text-lightgrey">
            {(live ? live.live.online : 0) === 1 ? 'visitor' : 'visitors'} on the public site right now
          </p>
          <p className="mt-3 border-t border-teal/20 pt-3 font-mono text-[9px] leading-4 text-lightgrey">
            Live presence is shown separately from the historical unique visitor counts and is not limited by the date range.
          </p>
        </div>
        <Card title="Pages being viewed right now">
          <RankList items={livePages} empty={live && live.connected ? 'No one is on the public site at the moment.' : 'Waiting for the realtime connection...'} />
        </Card>
      </div>

      {loading && !summary ? (
        <p className="border border-dashed border-secondgrey bg-white px-6 py-12 text-center font-mono text-xs text-lightgrey">Loading analytics...</p>
      ) : null}

      {overview && (
        <>
          <p className="font-mono text-[10px] leading-5 text-lightgrey">
            Showing {from} to {to}
            {range && range.from ? ' · server range ' + range.from.slice(0, 10) + ' to ' + range.to.slice(0, 10) : ''}
            {' '}· daily buckets in {timezone}
            {refreshing ? ' · refreshing...' : ''}
          </p>

          {/* Audience */}
          <Card title="Audience" caption="Unique counts use anonymous server-issued ids, not the live counter">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Unique visitors" value={number(overview.uniqueVisitors)} />
              <Stat label="Sessions" value={number(overview.sessions)} />
              <Stat label="Visitor profiles active" value={number(overview.visitorProfiles)} note="Seen in this range" />
              <Stat label="New visitors" value={number(overview.newVisitors)} note="First seen in this range" />
              <Stat label="Returning visitors" value={number(overview.returningVisitors)} />
              <Stat label="Page views" value={number(overview.pageviews)} />
              <Stat label="Tracked events" value={number(overview.events)} />
              <Stat label="Contact submissions" value={number(overview.contactSubmits)} />
            </div>
          </Card>

          {/* Engagement */}
          <Card title="Content & link engagement" caption="From scroll views, clicks and downloads">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Project views" value={number(overview.projectViews)} />
              <Stat label="Blog post views" value={number(overview.blogViews)} />
              <Stat label="GitHub clicks" value={number(overview.githubClicks)} />
              <Stat label="Resume downloads" value={number(overview.resumeDownloads)} />
            </div>
          </Card>

          {/* Bookings */}
          <Card title="Cal.com bookings" caption="Booking button clicks are tracked; confirmed bookings come from verified Cal.com webhooks">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Stat label="Booking button clicks" value={number(overview.bookingClicks)} />
              <Stat label="Bookings created" value={number(overview.bookings)} />
              <Stat label="Rescheduled" value={number(overview.bookingsRescheduled)} />
              <Stat label="Cancelled / rejected" value={number(overview.bookingsCancelled)} />
              <Stat
                label="Click-to-booking rate"
                value={overview.bookingConversionRate === null || overview.bookingConversionRate === undefined ? '—' : overview.bookingConversionRate + '%'}
                note={overview.bookingConversionRate === null || overview.bookingConversionRate === undefined ? 'No booking clicks in range' : 'Bookings / booking clicks'}
              />
            </div>
          </Card>

          {/* Time series charts */}
          <div className="grid gap-4 xl:grid-cols-2">
            <Card title="Traffic over time" caption={'Daily totals · ' + timezone}>
              {!hasSeries ? (
                <p className="font-mono text-xs text-lightgrey">No days in this range.</p>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                      <CartesianGrid stroke="#EEF8F6" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={{ stroke: '#E2E8F0' }} minTickGap={18} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={false} width={44} />
                      <Tooltip
                        {...CHART_TOOLTIP}
                        labelFormatter={function (_, payload) {
                          return payload && payload[0] && payload[0].payload ? payload[0].payload.date : '';
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }} />
                      <Line type="monotone" dataKey="pageviews" name="Page views" stroke={CHART_COLORS.pageviews} strokeWidth={2} dot={singlePoint} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="events" name="Events" stroke={CHART_COLORS.events} strokeWidth={1.5} dot={singlePoint} activeDot={{ r: 3 }} />
                      <Line type="monotone" dataKey="uniqueVisitors" name="Unique visitors" stroke={CHART_COLORS.uniqueVisitors} strokeWidth={1.5} dot={singlePoint} activeDot={{ r: 3 }} />
                      <Line type="monotone" dataKey="sessions" name="Sessions" stroke={CHART_COLORS.sessions} strokeWidth={1.5} strokeDasharray="4 3" dot={singlePoint} activeDot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card title="Submissions, downloads & bookings" caption={'Daily totals · ' + timezone}>
              {!hasSeries ? (
                <p className="font-mono text-xs text-lightgrey">No days in this range.</p>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                      <CartesianGrid stroke="#EEF8F6" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={{ stroke: '#E2E8F0' }} minTickGap={18} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={false} width={44} />
                      <Tooltip
                        {...CHART_TOOLTIP}
                        labelFormatter={function (_, payload) {
                          return payload && payload[0] && payload[0].payload ? payload[0].payload.date : '';
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }} />
                      <Bar dataKey="contactSubmits" name="Contact submissions" fill={CHART_COLORS.contactSubmits} radius={[0, 0, 0, 0]} />
                      <Bar dataKey="resumeDownloads" name="Resume downloads" fill={CHART_COLORS.resumeDownloads} radius={[0, 0, 0, 0]} />
                      <Bar dataKey="bookings" name="Bookings (webhooks)" fill={CHART_COLORS.bookings} radius={[0, 0, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Breakdowns */}
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <Card title="Top pages">
              <RankList items={summary.topPages} empty="No page views in this range yet." />
            </Card>
            <Card title="Top clicked links">
              <RankList items={summary.topClicks} empty="No tracked clicks in this range yet." />
            </Card>
            <Card title="Most viewed projects">
              <RankList items={topProjects} empty="No project views in this range yet." />
            </Card>
            <Card title="Most viewed blog posts">
              <RankList items={topPosts} empty="No blog post views in this range yet." />
            </Card>
            <Card title="Traffic sources">
              <RankList items={summary.sources} empty="No page views in this range yet." />
            </Card>
            <Card title="Devices">
              <RankList items={summary.devices} empty="No device data in this range yet." />
            </Card>
          </div>

          <Card title="Tracked event types" caption="All analytics events in the selected range">
            {(!summary.eventTypes || summary.eventTypes.length === 0) ? (
              <p className="font-mono text-xs text-lightgrey">No events in this range yet.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.eventTypes} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 24 }}>
                    <CartesianGrid stroke="#EEF8F6" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={{ stroke: '#E2E8F0' }} />
                    <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 10, fill: '#243247', fontFamily: 'JetBrains Mono, monospace' }} tickLine={false} axisLine={false} />
                    <Tooltip {...CHART_TOOLTIP} />
                    <Bar dataKey="count" name="Events" fill={CHART_COLORS.pageviews} radius={[0, 0, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
