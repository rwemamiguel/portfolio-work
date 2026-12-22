import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AdminSidebar, { ITEMS } from './AdminSidebar.jsx';
import { AdminLiveProvider, useAdminLive } from './AdminLive.jsx';
import ToastStack from './ToastStack.jsx';
import OverviewPanel from './OverviewPanel.jsx';
import ResourceManager from './ResourceManager.jsx';
import InboxPanel from './InboxPanel.jsx';
import AppointmentsPanel from './AppointmentsPanel.jsx';
import ChatPanel from './ChatPanel.jsx';
import AnalyticsPanel from './AnalyticsPanel.jsx';
import NotificationsPanel from './NotificationsPanel.jsx';
import MediaLibraryPanel from './MediaLibraryPanel.jsx';
import ResumePanel from './ResumePanel.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import SecurityPanel from './SecurityPanel.jsx';
import { RESOURCES } from './resources.js';

const PANEL_KEYS = ['overview', 'inbox', 'appointments', 'chat', 'analytics', 'notifications', 'media', 'resume', 'settings', 'security'];

function sectionFromHash() {
  const raw = (window.location.hash || '').replace(/^#/, '');
  return ITEMS.some(function (item) { return item.key === raw; }) ? raw : 'overview';
}

function Dashboard() {
  const [section, setSection] = useState(sectionFromHash);
  const [settings, setSettings] = useState(null);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const { logout } = useAuth();
  const live = useAdminLive();

  useEffect(function () {
    api.getSettings().then(setSettings).catch(function () {});
  }, []);

  useEffect(function () {
    live.setViewing(section);
    try {
      const next = '#' + section;
      if (window.location.hash !== next) window.history.replaceState(null, '', next);
    } catch (err) {
      /* history is unavailable in some embedded browsers */
    }
  }, [section]);

  const badges = {
    inbox: live.unreadInbox,
    chat: live.unreadChats,
    notifications: live.unreadNotifications,
  };
  const current = ITEMS.find(function (item) { return item.key === section; });
  const resource = RESOURCES[section];
  const adminName = settings?.fullName || 'Admin';
  const adminInitial = adminName.trim().charAt(0).toUpperCase() || 'A';

  const matches = useMemo(function () {
    const query = search.trim().toLowerCase();
    if (!query) return [];
    return ITEMS.filter(function (item) {
      return item.label.toLowerCase().indexOf(query) !== -1 || item.key.indexOf(query) !== -1;
    });
  }, [search]);

  function goTo(key) {
    setSection(key);
    setSearch('');
    setSearchOpen(false);
  }

  function onSearchKeyDown(event) {
    if (event.key === 'Enter' && matches.length > 0) {
      event.preventDefault();
      goTo(matches[0].key);
      return;
    }
    if (event.key === 'Escape') {
      setSearch('');
      setSearchOpen(false);
      event.currentTarget.blur();
    }
  }

  // After a settings save, refresh the copy the top bar and other panels read.
  function onSettingsChange(updated) {
    if (updated) setSettings(updated);
  }

  return (
    <div className="relative flex min-h-screen bg-slate">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 bg-grid-soft opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_5%,transparent_65%)]" />
      <div aria-hidden="true" className="pointer-events-none fixed -right-40 -top-40 -z-0 h-[420px] w-[420px] rounded-full bg-white/[0.05] blur-[130px]" />
      <div aria-hidden="true" className="pointer-events-none fixed -left-44 bottom-0 -z-0 h-[380px] w-[380px] rounded-full bg-white/[0.03] blur-[120px]" />

      <AdminSidebar active={section} onSelect={setSection} onLogout={logout} settings={settings} badges={badges} />
      <ToastStack onNavigate={setSection} />

      <main className="relative z-10 min-w-0 flex-1">
        {/* Top header bar: search + status + member area */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090B]/80 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-7 lg:px-9">
            {/* Phones and tablets: sidebar replaced by a section dropdown */}
            <select
              aria-label="Dashboard section"
              value={section}
              onChange={function (e) { setSection(e.target.value); }}
              className="input min-w-0 flex-1 py-2 font-mono text-xs lg:hidden"
            >
              {ITEMS.map(function (item) {
                const count = badges[item.key];
                return <option key={item.key} value={item.key}>{item.label}{count > 0 ? ' (' + count + ')' : ''}</option>;
              })}
            </select>

            {/* Search (desktop / tablet) */}
            <div className="relative hidden min-w-0 flex-1 sm:block lg:max-w-sm">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
                </svg>
              </span>
              <input
                type="search"
                value={search}
                onChange={function (e) { setSearch(e.target.value); setSearchOpen(true); }}
                onFocus={function () { setSearchOpen(true); }}
                onBlur={function () { window.setTimeout(function () { setSearchOpen(false); }, 120); }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search dashboard..."
                aria-label="Search dashboard sections"
                className="input w-full py-2 pl-9 font-mono text-xs"
              />
              {searchOpen && search.trim() && (
                <div className="dash-fade absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-white/12 bg-[#111113] p-1.5 shadow-soft">
                  {matches.length === 0 ? (
                    <p className="px-3 py-2 font-mono text-[11px] text-lightgrey">No matching section.</p>
                  ) : (
                    matches.map(function (item) {
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onMouseDown={function (e) { e.preventDefault(); goTo(item.key); }}
                          className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs text-neutral-300 transition-colors hover:bg-white hover:text-black"
                        >
                          <span>{item.label}</span>
                          <span className="font-mono text-[9px] uppercase tracking-[0.14em] opacity-60">{item.key}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span
                className={
                  'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[10px] ' +
                  (live.connected
                    ? 'border-white/15 bg-white/[0.05] text-neutral-200'
                    : 'border-warning/30 bg-white/[0.03] text-warning')
                }
              >
                <span className={'h-1.5 w-1.5 rounded-full ' + (live.connected ? 'dash-live-dot bg-white' : 'animate-pulse bg-warning')} aria-hidden="true" />
                <span className="hidden sm:inline">{live.connected ? 'Realtime connected' : 'Reconnecting...'}</span>
                <span className="sm:hidden">{live.connected ? 'Live' : '...'}</span>
              </span>

              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] text-lightgrey transition-colors hover:border-white/30 hover:text-white md:inline-flex"
              >
                View site &#8599;
              </a>

              <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white font-display text-xs font-semibold text-black" aria-hidden="true">
                  {adminInitial}
                </span>
                <span className="hidden max-w-[9rem] truncate text-xs font-medium text-neutral-200 sm:inline">{adminName}</span>
              </span>

              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                title="Log out"
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-lightgrey transition-colors hover:border-white/30 hover:bg-white hover:text-black lg:hidden"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
                </svg>
              </button>
            </div>
          </div>
        </header>

        <div className="px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <div className={section === 'analytics' || section === 'appointments' ? 'max-w-7xl' : 'max-w-6xl'}>
            <div className="dash-anim mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500">
                  <span>Dashboard</span>
                  <span aria-hidden="true">/</span>
                  <span className="text-neutral-300">{current ? current.label : 'Overview'}</span>
                </nav>
                <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{current ? current.label : ''}</h1>
                <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-lightgrey">Manage your portfolio content &amp; activity</p>
              </div>
              {PANEL_KEYS.indexOf(section) !== -1 && (
                <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] text-lightgrey sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-white/60" aria-hidden="true" />
                  Auto-saved draft state
                </span>
              )}
            </div>

            <div key={section} className="dash-fade">
              {section === 'overview' && <OverviewPanel onNavigate={setSection} settings={settings} />}
              {resource && <ResourceManager key={section} config={resource} />}
              {section === 'inbox' && <InboxPanel onChange={live.refreshInboxUnread} />}
              {section === 'appointments' && <AppointmentsPanel />}
              {section === 'chat' && <ChatPanel />}
              {section === 'analytics' && <AnalyticsPanel />}
              {section === 'notifications' && <NotificationsPanel onNavigate={setSection} />}
              {section === 'media' && <MediaLibraryPanel settings={settings} />}
              {section === 'resume' && <ResumePanel settings={settings} onSettingsChange={onSettingsChange} />}
              {section === 'settings' && <SettingsPanel settings={settings} onSettingsChange={onSettingsChange} />}
              {section === 'security' && <SecurityPanel />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// The live connection exists only while the dashboard is open (that is what "chat is online" means)
export default function AdminDashboard() {
  return (
    <AdminLiveProvider>
      <Dashboard />
    </AdminLiveProvider>
  );
}
