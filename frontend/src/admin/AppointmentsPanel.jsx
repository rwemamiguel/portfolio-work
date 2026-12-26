import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { api } from '../api/client.js';
import { toDateInput } from '../lib/format.js';
import { useAdminLive } from './AdminLive.jsx';
import { TableSkeleton, CalendarSkeleton, Skeleton } from '../components/Skeleton.jsx';

// Links from webhook payloads are only rendered when they are plain http(s) URLs.
function safeHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value.trim()) ? value.trim() : '';
}

const BROWSER_TZ = (function () {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch (err) {
    return 'UTC';
  }
})();

const STATUS_META = {
  scheduled: { label: 'Scheduled', className: 'border-acid/40 bg-acid/[0.08] text-acid' },
  rescheduled: { label: 'Rescheduled', className: 'border-warning/40 bg-warning/5 text-warning' },
  cancelled: { label: 'Cancelled', className: 'border-error/40 bg-error/5 text-error' },
  rejected: { label: 'Rejected', className: 'border-error/40 bg-error/5 text-error' },
  completed: { label: 'Completed', className: 'border-secondgrey bg-surface-0 text-lightgrey' },
};

const CHIP_META = {
  scheduled: 'border-acid/40 bg-acid/[0.08] text-acid hover:border-acid',
  rescheduled: 'border-warning/40 bg-warning/5 text-warning hover:border-warning',
  cancelled: 'border-error/40 bg-error/5 text-error line-through hover:border-error',
  rejected: 'border-error/40 bg-error/5 text-error line-through hover:border-error',
  completed: 'border-secondgrey bg-surface-0 text-lightgrey hover:border-muted',
};

const STATUS_FILTERS = [
  { value: '', label: 'Any status' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'completed', label: 'Completed' },
];

const SCOPE_FILTERS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'all', label: 'All' },
];

function inZone(value, timezone, pattern) {
  if (!value) return '';
  try {
    return formatInTimeZone(new Date(value), timezone || BROWSER_TZ, pattern);
  } catch (err) {
    return new Date(value).toLocaleString();
  }
}

const UNKNOWN_STATUS_META = {
  label: 'Unknown status',
  className: 'border-secondgrey bg-surface-0 text-lightgrey',
};

function statusMeta(status) {
  return STATUS_META[status] || { ...UNKNOWN_STATUS_META, label: status ? String(status) : UNKNOWN_STATUS_META.label };
}

function statusChip(status) {
  return CHIP_META[status] || 'border-secondgrey bg-surface-0 text-lightgrey hover:border-muted';
}

function StatusBadge({ status }) {
  const meta = statusMeta(status);
  return <span className={'badge ' + meta.className}>{meta.label}</span>;
}

function localDayStart(value) {
  if (!value) return undefined;
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function localDayEnd(value) {
  if (!value) return undefined;
  const date = new Date(value + 'T23:59:59.999');
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function attendeeZone(appointment) {
  return (appointment && (appointment.timezone || appointment.attendeeTimezone)) || '';
}

// Appointments are synced from Cal.com through signed webhooks. The dashboard only reads
// them and can attach a private internal note - booking state is never editable here.
export default function AppointmentsPanel() {
  const live = useAdminLive();
  const tick = live ? live.appointmentTick : 0;

  const [view, setView] = useState('list'); // list | calendar

  // List filters
  const [scope, setScope] = useState('upcoming');
  const [status, setStatus] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [list, setList] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');

  // Calendar
  const [monthDate, setMonthDate] = useState(function () { return startOfMonth(new Date()); });
  const [monthItems, setMonthItems] = useState([]);
  const [calLoading, setCalLoading] = useState(false);
  const [calError, setCalError] = useState('');

  // Detail
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  const requestRef = useRef(0);
  const calRequestRef = useRef(0);
  const calGridKeyRef = useRef('');
  const selectedRef = useRef(null);
  selectedRef.current = selected;

  useEffect(function () {
    const timer = window.setTimeout(function () { setQuery(queryInput.trim()); }, 350);
    return function () { window.clearTimeout(timer); };
  }, [queryInput]);

  useEffect(function () {
    setPage(1);
  }, [scope, status, query, fromDate, toDate]);

  // ---- List loader ----
  const loadList = useCallback(function () {
    const requestId = ++requestRef.current;
    return api.appointments.list({
      scope: scope === 'all' ? undefined : scope,
      status: status || undefined,
      q: query || undefined,
      from: localDayStart(fromDate),
      to: localDayEnd(toDate),
      page: page,
      limit: 15,
    })
      .then(function (data) {
        if (requestId !== requestRef.current) return;
        const next = {
          items: Array.isArray(data && data.items) ? data.items : [],
          total: Number(data && data.total) || 0,
          page: Number(data && data.page) || 1,
          pages: Number(data && data.pages) || 1,
        };
        setList(next);
        setListError('');
        const current = selectedRef.current;
        if (current) {
          const fresh = next.items.find(function (item) { return item.id === current.id; });
          if (fresh) setSelected(fresh);
        }
      })
      .catch(function (err) {
        if (requestId === requestRef.current) setListError(err.message);
      })
      .finally(function () {
        if (requestId === requestRef.current) setListLoading(false);
      });
  }, [scope, status, query, fromDate, toDate, page]);

  useEffect(function () {
    if (view !== 'list') return;
    setListLoading(true);
    loadList();
  }, [view, loadList, tick]);

  // ---- Calendar loader (all appointments whose start falls inside the visible grid) ----
  const gridStart = useMemo(function () { return startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 }); }, [monthDate]);
  const gridEnd = useMemo(function () { return endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 }); }, [monthDate]);
  const gridDays = useMemo(function () { return eachDayOfInterval({ start: gridStart, end: gridEnd }); }, [gridStart, gridEnd]);

  const loadMonth = useCallback(function () {
    const requestId = ++calRequestRef.current;
    const from = gridStart.toISOString();
    const to = gridEnd.toISOString();
    // Switching months must not keep showing the previous month's bookings while the new
    // grid loads; same-month live refreshes keep the existing items on screen.
    const gridKey = from + '|' + to;
    if (calGridKeyRef.current !== gridKey) {
      calGridKeyRef.current = gridKey;
      setMonthItems([]);
      setCalError('');
    }
    setCalLoading(true);
    async function fetchAll() {
      const items = [];
      let pageNumber = 1;
      let pages = 1;
      do {
        const data = await api.appointments.list({ scope: 'all', from: from, to: to, page: pageNumber, limit: 100 });
        items.push.apply(items, Array.isArray(data && data.items) ? data.items : []);
        pages = Math.min(Number(data && data.pages) || 1, 20);
        pageNumber += 1;
      } while (pageNumber <= pages);
      return items;
    }
    fetchAll()
      .then(function (items) {
        if (requestId !== calRequestRef.current) return;
        setMonthItems(items);
        setCalError('');
      })
      .catch(function (err) {
        if (requestId === calRequestRef.current) setCalError(err.message);
      })
      .finally(function () {
        if (requestId === calRequestRef.current) setCalLoading(false);
      });
  }, [gridStart, gridEnd]);

  useEffect(function () {
    if (view !== 'calendar') return;
    loadMonth();
  }, [view, loadMonth, tick]);

  // Group calendar appointments by the browser's local calendar day.
  const byDay = useMemo(function () {
    const map = {};
    monthItems.forEach(function (item) {
      let key = '';
      try {
        key = formatInTimeZone(new Date(item.startTime), BROWSER_TZ, 'yyyy-MM-dd');
      } catch (err) {
        key = toDateInput(new Date(item.startTime));
      }
      if (!map[key]) map[key] = [];
      map[key].push(item);
    });
    Object.keys(map).forEach(function (key) {
      map[key].sort(function (a, b) { return new Date(a.startTime) - new Date(b.startTime); });
    });
    return map;
  }, [monthItems]);

  function openAppointment(appointment) {
    setSelected(appointment);
    setNote(appointment.internalNote || '');
    setNoteError('');
    setNoteSaved(false);
  }

  async function saveNote(event) {
    event.preventDefault();
    if (!selected) return;
    setSavingNote(true);
    setNoteError('');
    setNoteSaved(false);
    try {
      const updated = await api.appointments.updateNote(selected.id, note.trim());
      setSelected(updated);
      setNote(updated.internalNote || '');
      setList(function (previous) {
        if (!previous) return previous;
        return {
          ...previous,
          items: previous.items.map(function (item) { return item.id === updated.id ? updated : item; }),
        };
      });
      setMonthItems(function (previous) {
        return previous.map(function (item) { return item.id === updated.id ? updated : item; });
      });
      setNoteSaved(true);
    } catch (err) {
      setNoteError(err.message);
    } finally {
      setSavingNote(false);
    }
  }

  const hasListFilters = Boolean(query) || Boolean(status) || scope !== 'upcoming' || Boolean(fromDate) || Boolean(toDate);
  const listItems = list ? list.items : [];
  const selectedZone = attendeeZone(selected);
  const selectedZoneDiffers = Boolean(selectedZone && selectedZone !== BROWSER_TZ);

  return (
    <div className="animate-enter space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-4 shadow-card backdrop-blur">
        <div className="flex gap-1 rounded-full border border-secondgrey/70 bg-surface-0/60 p-1" role="group" aria-label="Appointments view">
          {[{ value: 'list', label: 'List' }, { value: 'calendar', label: 'Calendar' }].map(function (option) {
            const active = view === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={function () { setView(option.value); }}
                className={'rounded-full px-4 py-2 font-mono text-xs transition-all duration-200 ' + (active ? 'bg-acid text-black shadow-[0_8px_16px_-12px_rgba(198,244,50,0.35)]' : 'text-lightgrey hover:bg-white/[0.06] hover:text-whitish')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="font-mono text-[10px] leading-5 text-lightgrey">
          Synced from Cal.com signed webhooks · times shown in {BROWSER_TZ}
        </p>
      </div>

      {/* List filters */}
      {view === 'list' && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-4 shadow-card backdrop-blur sm:grid-cols-2 sm:p-5 lg:grid-cols-5">
          <div>
            <label className="label" htmlFor="appt-scope">When</label>
            <select id="appt-scope" className="input-sm" value={scope} onChange={function (e) { setScope(e.target.value); }}>
              {SCOPE_FILTERS.map(function (option) { return <option key={option.value} value={option.value}>{option.label}</option>; })}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="appt-status">Status</label>
            <select id="appt-status" className="input-sm" value={status} onChange={function (e) { setStatus(e.target.value); }}>
              {STATUS_FILTERS.map(function (option) { return <option key={option.value} value={option.value}>{option.label}</option>; })}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="appt-from">From</label>
            <input id="appt-from" type="date" className="input-sm" value={fromDate} onChange={function (e) { setFromDate(e.target.value); }} />
          </div>
          <div>
            <label className="label" htmlFor="appt-to">To</label>
            <input id="appt-to" type="date" className="input-sm" value={toDate} onChange={function (e) { setToDate(e.target.value); }} />
          </div>
          <div>
            <label className="label" htmlFor="appt-search">Search</label>
            <input
              id="appt-search"
              type="search"
              className="input-sm"
              placeholder="Name, email, event or booking id"
              value={queryInput}
              onChange={function (e) { setQueryInput(e.target.value); }}
            />
          </div>
        </div>
      )}

      {/* Calendar controls */}
      {view === 'calendar' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-secondgrey/80 bg-surface-1/95 px-4 py-3 shadow-card backdrop-blur">
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary btn-xs" onClick={function () { setMonthDate(function (d) { return subMonths(d, 1); }); }} aria-label="Previous month">&larr;</button>
            <button type="button" className="btn-secondary btn-xs" onClick={function () { setMonthDate(startOfMonth(new Date())); }}>Today</button>
            <button type="button" className="btn-secondary btn-xs" onClick={function () { setMonthDate(function (d) { return addMonths(d, 1); }); }} aria-label="Next month">&rarr;</button>
          </div>
          <p className="font-display text-lg font-semibold tracking-tight text-whitish">{format(monthDate, 'MMMM yyyy')}</p>
          {calLoading ? (
            <span role="status" aria-label="Loading bookings" className="chip font-mono">
              <span className="sr-only">Loading bookings...</span>
              <Skeleton className="skeleton-pill h-3 w-16" />
            </span>
          ) : (
            <span className="chip font-mono">{monthItems.length + (monthItems.length === 1 ? ' booking' : ' bookings')}</span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Main: list or calendar */}
        <div className="min-w-0">
          {view === 'list' ? (
            listLoading && listItems.length === 0 ? (
              <TableSkeleton rows={6} />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur">
                {listError && <p role="alert" className="border-b border-error/20 bg-error/5 px-4 py-3 font-mono text-xs text-error">{listError}</p>}
                {listItems.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-acid/15 bg-acid/[0.08] text-acid">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <rect x="4" y="6" width="16" height="15" rx="2" />
                        <path d="M4 10h16M8 3v4M16 3v4" strokeLinecap="round" />
                      </svg>
                    </span>
                    <p className="mt-4 font-display text-lg font-semibold text-whitish">No appointments found</p>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-lightgrey">
                      {hasListFilters
                        ? 'No bookings match these filters. Try a wider date range or "All".'
                        : 'When a visitor books through Cal.com, the signed webhook creates an appointment here automatically.'}
                    </p>
                    {hasListFilters && (
                      <button
                        type="button"
                        className="btn-secondary btn-xs mt-4"
                        onClick={function () { setScope('upcoming'); setStatus(''); setQueryInput(''); setQuery(''); setFromDate(''); setToDate(''); }}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead>
                        <tr>
                          <th className="table-head">When ({BROWSER_TZ})</th>
                          <th className="table-head">Attendee</th>
                          <th className="table-head">Event</th>
                          <th className="table-head">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {listItems.map(function (item) {
                          const active = selected && selected.id === item.id;
                          const zone = attendeeZone(item);
                          return (
                            <tr
                              key={item.id}
                              onClick={function () { openAppointment(item); }}
                              className={'cursor-pointer border-b border-secondgrey/60 align-top transition-colors last:border-b-0 ' + (active ? 'bg-acid/[0.08]' : 'hover:bg-white/[0.04]')}
                            >
                              <td className="px-4 py-3.5">
                                <button
                                  type="button"
                                  onClick={function (e) { e.stopPropagation(); openAppointment(item); }}
                                  className="text-left text-sm font-medium text-whitish hover:text-acid"
                                >
                                  {inZone(item.startTime, BROWSER_TZ, 'EEE, MMM d yyyy')}
                                  <span className="block font-mono text-[11px] font-normal text-lightgrey">
                                    {inZone(item.startTime, BROWSER_TZ, 'HH:mm')} – {inZone(item.endTime, BROWSER_TZ, 'HH:mm')}
                                  </span>
                                  {zone && zone !== BROWSER_TZ && (
                                    <span className="mt-0.5 block font-mono text-[10px] font-normal text-muted">their time {inZone(item.startTime, zone, 'HH:mm')}</span>
                                  )}
                                </button>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="text-sm text-whitish">{item.attendeeName || '(No name)'}</p>
                                <p className="break-all font-mono text-[11px] text-lightgrey">{item.attendeeEmail || ''}</p>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="text-sm text-whitish">{item.eventTitle || 'Appointment'}</p>
                                {item.meetingUrl && <p className="mt-0.5 font-mono text-[10px] text-acid">Meeting link attached</p>}
                              </td>
                              <td className="px-4 py-3.5"><StatusBadge status={item.status} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {list && list.pages > 1 && (
                  <div className="flex items-center justify-between gap-2 border-t border-secondgrey/70 px-3 py-3">
                    <button type="button" className="btn-secondary btn-xs" disabled={page <= 1 || listLoading} onClick={function () { setPage(page - 1); }}>&larr; Prev</button>
                    <span className="font-mono text-[10px] text-lightgrey">Page {list.page} of {list.pages} · {list.total} total</span>
                    <button type="button" className="btn-secondary btn-xs" disabled={page >= list.pages || listLoading} onClick={function () { setPage(page + 1); }}>Next &rarr;</button>
                  </div>
                )}
              </div>
            )
          ) : calLoading && monthItems.length === 0 ? (
            <>
              {calError && <p role="alert" className="mb-3 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">{calError}</p>}
              <CalendarSkeleton />
            </>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1/95 shadow-card backdrop-blur">
              {calError && <p role="alert" className="border-b border-error/20 bg-error/5 px-4 py-3 font-mono text-xs text-error">{calError}</p>}
              <div className="overflow-x-auto">
                <div className="min-w-[620px]">
                  <div className="grid grid-cols-7 border-b border-secondgrey/70 bg-white/[0.03]">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (day) {
                      return <div key={day} className="px-2 py-2.5 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-lightgrey">{day}</div>;
                    })}
                  </div>
                  <div className="grid grid-cols-7">
                    {gridDays.map(function (day, dayIndex) {
                      const key = format(day, 'yyyy-MM-dd');
                      const dayItems = byDay[key] || [];
                      const inMonth = isSameMonth(day, monthDate);
                      const today = format(new Date(), 'yyyy-MM-dd') === key;
                      const lastCol = dayIndex % 7 === 6;
                      return (
                        <div
                          key={key}
                          className={
                            'min-h-[112px] border-b border-secondgrey/60 p-1.5 ' +
                            (lastCol ? '' : 'border-r ') +
                            (inMonth ? 'bg-surface-1' : 'bg-surface-0/60')
                          }
                        >
                          <div className="mb-1 flex items-center justify-between">
                            <span
                              className={
                                'grid h-6 w-6 place-items-center rounded-full font-mono text-[11px] ' +
                                (today ? 'bg-white text-black' : inMonth ? 'text-whitish' : 'text-muted')
                              }
                            >
                              {format(day, 'd')}
                            </span>
                            {dayItems.length > 0 && <span className="font-mono text-[9px] text-lightgrey">{dayItems.length}</span>}
                          </div>
                          <div className="space-y-1">
                            {dayItems.slice(0, 4).map(function (item) {
                              const active = selected && selected.id === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  title={(item.attendeeName || 'Appointment') + ' · ' + statusMeta(item.status).label}
                                  onClick={function () { openAppointment(item); }}
                                  className={
                                    'block w-full truncate rounded-md border px-1.5 py-0.5 text-left font-mono text-[10px] transition-colors ' +
                                    statusChip(item.status) +
                                    (active ? ' ring-1 ring-acid' : '')
                                  }
                                >
                                  {inZone(item.startTime, BROWSER_TZ, 'HH:mm')} {item.attendeeName || item.eventTitle || 'Booking'}
                                </button>
                              );
                            })}
                            {dayItems.length > 4 && (
                              <button
                                type="button"
                                title={'Show all ' + dayItems.length + ' bookings on ' + format(day, 'MMM d')}
                                onClick={function () {
                                  setScope('all');
                                  setStatus('');
                                  setQueryInput('');
                                  setQuery('');
                                  setFromDate(key);
                                  setToDate(key);
                                  setView('list');
                                }}
                                className="block w-full rounded-md px-1 py-0.5 text-left font-mono text-[9px] text-acid underline decoration-acid/30 underline-offset-2 transition-colors hover:bg-acid/[0.08]"
                              >
                                +{dayItems.length - 4} more
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
          {view === 'calendar' && (
            <div className="mt-3 flex flex-wrap gap-3 font-mono text-[10px] text-lightgrey">
              {Object.keys(STATUS_META).map(function (key) {
                return (
                  <span key={key} className="flex items-center gap-1.5">
                    <span className={'inline-block h-2.5 w-2.5 rounded-sm border ' + CHIP_META[key]} />
                    {STATUS_META[key].label}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Detail */}
        <aside className="min-w-0 self-start rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-5 shadow-card backdrop-blur">
          {!selected ? (
            <div className="py-6 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-acid/15 bg-acid/[0.08] text-acid">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="4" y="6" width="16" height="15" rx="2" />
                  <path d="M4 10h16M8 3v4M16 3v4" strokeLinecap="round" />
                </svg>
              </span>
              <p className="mt-4 font-display text-lg font-semibold text-whitish">Select an appointment</p>
              <p className="mt-2 text-sm leading-6 text-lightgrey">
                Pick a booking from the list or calendar to see the attendee details, meeting link and your private notes.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="eyebrow">Appointment</p>
                  <h2 className="mt-2 break-words font-display text-xl font-semibold tracking-tight text-whitish">{selected.eventTitle || 'Appointment'}</h2>
                </div>
                <StatusBadge status={selected.status} />
              </div>

              <dl className="mt-5 space-y-3.5 text-sm">
                <div className="rounded-xl border border-secondgrey/70 bg-surface-0/50 px-3.5 py-3">
                  <dt className="label mb-1">When ({BROWSER_TZ})</dt>
                  <dd className="text-whitish">
                    {inZone(selected.startTime, BROWSER_TZ, 'EEEE, MMM d, yyyy')}
                    <span className="block font-mono text-xs text-lightgrey">
                      {inZone(selected.startTime, BROWSER_TZ, 'HH:mm')} – {inZone(selected.endTime, BROWSER_TZ, 'HH:mm')}
                    </span>
                  </dd>
                </div>
                {selectedZoneDiffers && (
                  <div>
                    <dt className="label mb-0.5">Attendee&apos;s local time ({selectedZone})</dt>
                    <dd className="font-mono text-xs text-lightgrey">
                      {inZone(selected.startTime, selectedZone, 'EEE, MMM d, yyyy HH:mm')} – {inZone(selected.endTime, selectedZone, 'HH:mm')}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="label mb-0.5">Attendee</dt>
                  <dd className="text-whitish">{selected.attendeeName || '(No name)'}</dd>
                  <dd className="break-all font-mono text-xs text-lightgrey">{selected.attendeeEmail || ''}</dd>
                </div>
                {(selected.organizerName || selected.organizerEmail) && (
                  <div>
                    <dt className="label mb-0.5">Organizer</dt>
                    <dd className="text-whitish">{selected.organizerName || selected.organizerEmail}</dd>
                    {selected.organizerName && selected.organizerEmail && (
                      <dd className="break-all font-mono text-xs text-lightgrey">{selected.organizerEmail}</dd>
                    )}
                  </div>
                )}
                {safeHttpUrl(selected.meetingUrl) && (
                  <div>
                    <dt className="label mb-0.5">Meeting link</dt>
                    <dd>
                      <a href={safeHttpUrl(selected.meetingUrl)} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-xs text-acid underline underline-offset-4">
                        {safeHttpUrl(selected.meetingUrl)}
                      </a>
                    </dd>
                  </div>
                )}
                {selected.location && (
                  <div>
                    <dt className="label mb-0.5">Location</dt>
                    <dd className="break-words text-sm text-lightgrey">{selected.location}</dd>
                  </div>
                )}
                {selected.cancellationReason && (
                  <div>
                    <dt className="label mb-0.5">Cancellation reason</dt>
                    <dd className="rounded-xl border border-error/25 bg-error/5 px-3.5 py-2.5 text-sm text-error">{selected.cancellationReason}</dd>
                  </div>
                )}
                {selected.additionalInfo && (
                  <div>
                    <dt className="label mb-0.5">Notes from the visitor</dt>
                    <dd className="whitespace-pre-wrap break-words rounded-xl border border-secondgrey/80 bg-surface-0/70 p-3.5 text-sm leading-6 text-lightgrey">{selected.additionalInfo}</dd>
                  </div>
                )}
                <div>
                  <dt className="label mb-0.5">Cal.com booking</dt>
                  <dd className="break-all font-mono text-[10px] text-lightgrey">
                    {selected.calBookingUid}
                    {safeHttpUrl(selected.calBookingUrl) && (
                      <>
                        {' · '}
                        <a href={safeHttpUrl(selected.calBookingUrl)} target="_blank" rel="noopener noreferrer" className="text-acid underline underline-offset-2">open in Cal.com</a>
                      </>
                    )}
                  </dd>
                </div>
              </dl>

              {selected.rescheduleUid && (
                <p className="mt-3 rounded-xl border border-warning/25 bg-warning/5 px-3.5 py-2.5 font-mono text-[10px] leading-5 text-warning">
                  This booking replaced an earlier one (previous booking id {selected.rescheduleUid}). The earlier record is kept for history.
                </p>
              )}
              {selected.rescheduledToUid && (
                <p className="mt-3 rounded-xl border border-warning/25 bg-warning/5 px-3.5 py-2.5 font-mono text-[10px] leading-5 text-warning">
                  Superseded: this booking was moved to a new time. The newer record holds the active booking.
                </p>
              )}

              <form onSubmit={saveNote} className="mt-6 border-t border-secondgrey/70 pt-5">
                <label className="label" htmlFor="appt-note">Private internal note</label>
                <textarea
                  id="appt-note"
                  className="input min-h-[110px] text-sm leading-6"
                  maxLength={2000}
                  placeholder="Only visible in this dashboard. Never sent to the attendee."
                  value={note}
                  onChange={function (e) { setNote(e.target.value); if (noteSaved) setNoteSaved(false); if (noteError) setNoteError(''); }}
                />
                {noteError && <p role="alert" className="mt-2 font-mono text-[11px] text-error">{noteError}</p>}
                {noteSaved && <p role="status" className="mt-2 font-mono text-[11px] text-success">Note saved.</p>}
                <button type="submit" className="btn-primary btn-xs mt-3" disabled={savingNote || note.trim() === (selected.internalNote || '')}>
                  {savingNote ? 'Saving...' : 'Save note'}
                </button>
              </form>

              <p className="mt-5 border-t border-secondgrey/70 pt-4 font-mono text-[10px] leading-5 text-lightgrey">
                Booking state (scheduled, rescheduled, cancelled, rejected) changes only through verified Cal.com webhooks, so this panel is read-only for dates and status.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
