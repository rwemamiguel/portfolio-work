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
const SIDEBAR_KEY = 'adminSidebarCollapsed';

function sectionFromHash() {
  const raw = (window.location.hash || '').replace(/^#/, '');
  return ITEMS.some(function (item) { return item.key === raw; }) ? raw : 'overview';
}

function readCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === '1';
  } catch (err) {
    return false;
  }
}

function Dashboard() {
  const [section, setSection] = useState(sectionFromHash);
  const [settings, setSettings] = useState(null);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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

  // Mobile sidebar drawer: close on Escape, lock page scroll, and reset when resizing to desktop.
  useEffect(function () {
    if (!mobileNavOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') setMobileNavOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return function () {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  useEffect(function () {
    function onResize() {
      if (window.innerWidth >= 1024) setMobileNavOpen(false);
    }
    window.addEventListener('resize', onResize);
    return function () { window.removeEventListener('resize', onResize); };
  }, []);

  function toggleCollapsed() {
    setCollapsed(function (current) {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
      } catch (err) {
        /* storage blocked */
      }
      return next;
    });
  }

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
    setMobileNavOpen(false);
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
    <div className="admin-ui relative flex min-h-screen bg-slate">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 bg-grid-soft opacity-30 [mask-image:radial-gradient(ellipse_at_top,black_5%,transparent_65%)]" />
      <div aria-hidden="true" className="pointer-events-none fixed -right-40 -top-40 -z-0 h-[420px] w-[420px] rounded-full bg-[#C6F432]/[0.08] blur-[130px]" />
      <div aria-hidden="true" className="pointer-events-none fixed -left-44 bottom-0 -z-0 h-[380px] w-[380px] rounded-full bg-[#A3D11B]/[0.06] blur-[120px]" />

      <AdminSidebar
        active={section}
        onSelect={setSection}
        onLogout={logout}
        settings={settings}
        badges={badges}
        collapsed={collapsed}
        mobileOpen={mobileNavOpen}
        onCloseMobile={function () { setMobileNavOpen(false); }}
      />
      <ToastStack onNavigate={goTo} />

      <main className="relative z-10 min-w-0 flex-1">
        {/* Top header bar: navigation toggles + search + status + member area */}
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#08090C]/85 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-3 lg:px-6 xl:px-8">
            {/* Phones / tablets: open the sidebar as a drawer */}
            <button
              type="button"
              onClick={function () { setMobileNavOpen(true); }}
              aria-label="Open navigation"
              aria-controls="admin-sidebar"
              title="Open navigation"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-lightgrey transition-colors hover:border-acid/40 hover:text-acid lg:hidden"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            {/* Desktop: collapse the sidebar to an icon rail */}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-lightgrey transition-colors hover:border-acid/40 hover:text-acid lg:grid"
            >
              {collapsed ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 17l5-5-5-5M13 17l5-5-5-5" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 17l-5-5 5-5M11 17l-5-5 5-5" />
                </svg>
              )}
            </button>

            {/* Phones: compact section dropdown stays available alongside the drawer */}
            <select
              aria-label="Dashboard section"
              value={section}
              onChange={function (e) { setSection(e.target.value); }}
              className="input min-w-0 flex-1 py-2 font-mono text-xs md:hidden"
            >
              {ITEMS.map(function (item) {
                const count = badges[item.key];
                return <option key={item.key} value={item.key}>{item.label}{count > 0 ? ' (' + count + ')' : ''}</option>;
              })}
            </select>

            {/* Tablets / desktop: search */}
            <div className="relative hidden min-w-0 flex-1 md:block lg:max-w-md">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden="true">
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
                placeholder="Search..."
                aria-label="Search dashboard sections"
                className="w-full rounded-lg border border-white/[0.07] bg-white/[0.03] py-2 pl-9 pr-4 font-mono text-xs text-whitish placeholder:text-neutral-500 transition-all duration-200 focus:border-acid/60 focus:bg-[#0D0E11] focus:outline-none focus:ring-4 focus:ring-acid/10"
              />
              {searchOpen && search.trim() && (
                <div className="dash-fade absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-white/10 bg-[#111216] p-1.5 shadow-soft">
                  {matches.length === 0 ? (
                    <p className="px-3 py-2 font-mono text-[11px] text-lightgrey">No matching section.</p>
                  ) : (
                    matches.map(function (item) {
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onMouseDown={function (e) { e.preventDefault(); goTo(item.key); }}
                          className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs text-neutral-300 transition-colors hover:bg-acid/10 hover:text-white"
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

            <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span
                className={
                  'inline-flex items-center gap-2 rounded-full border px-2.5 py-1.5 font-mono text-[10px] sm:px-3 ' +
                  (live.connected
                    ? 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300'
                    : 'border-warning/30 bg-warning/[0.05] text-warning')
                }
              >
                <span className={'h-1.5 w-1.5 rounded-full ' + (live.connected ? 'dash-live-dot bg-emerald-400' : 'animate-pulse bg-warning')} aria-hidden="true" />
                <span className="hidden sm:inline">{live.connected ? 'Realtime connected' : 'Reconnecting...'}</span>
                <span className="sm:hidden">{live.connected ? 'Live' : '...'}</span>
              </span>

              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 font-mono text-[10px] text-lightgrey transition-colors hover:border-acid/45 hover:text-white md:inline-flex"
              >
                View site &#8599;
              </a>

              <span className="flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] p-1 xl:pr-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-acid to-[#A3D11B] font-display text-xs font-semibold text-black" aria-hidden="true">
                  {adminInitial}
                </span>
                <span className="hidden max-w-[9rem] truncate text-xs font-medium text-neutral-200 xl:inline">{adminName}</span>
              </span>

              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                title="Log out"
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-lightgrey transition-colors hover:border-acid/45 hover:text-white lg:hidden"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
                </svg>
              </button>
            </div>
          </div>
        </header>

        <div className={'px-3 py-5 sm:px-5 sm:py-6 lg:px-7 lg:py-8 xl:px-8 ' + (section === 'overview' ? '' : 'pb-24 sm:pb-28')}>
          <div className={section === 'analytics' || section === 'appointments' ? 'max-w-7xl' : 'max-w-6xl'}>
            <div className="dash-anim mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-7 sm:gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-[1.65rem] font-semibold tracking-tight text-white sm:text-[2rem]">
                  {current ? current.label : ''}
                </h1>
                <p className="mt-1.5 max-w-xl text-xs text-lightgrey sm:text-[13px]">Manage your portfolio content &amp; activity in one place.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {PANEL_KEYS.indexOf(section) !== -1 && (
                  <span className="hidden items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 font-mono text-[10px] text-lightgrey sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden="true" />
                    Auto-saved draft state
                  </span>
                )}
                {section === 'overview' && (
                  <button
                    type="button"
                    onClick={function () { goTo('projects'); }}
                    className="btn-primary px-4 py-2.5 text-xs"
                  >
                    <span className="font-mono text-base leading-none" aria-hidden="true">+</span>
                    Add project
                  </button>
                )}
              </div>
            </div>

            <div key={section} className="dash-fade">
              {section === 'overview' && <OverviewPanel onNavigate={goTo} settings={settings} />}
              {resource && <ResourceManager key={section} config={resource} />}
              {section === 'inbox' && <InboxPanel onChange={live.refreshInboxUnread} />}
              {section === 'appointments' && <AppointmentsPanel />}
              {section === 'chat' && <ChatPanel />}
              {section === 'analytics' && <AnalyticsPanel />}
              {section === 'notifications' && <NotificationsPanel onNavigate={goTo} />}
              {section === 'media' && <MediaLibraryPanel settings={settings} />}
              {section === 'resume' && <ResumePanel settings={settings} onSettingsChange={onSettingsChange} />}
              {section === 'settings' && <SettingsPanel settings={settings} onSettingsChange={onSettingsChange} />}
              {section === 'security' && <SecurityPanel />}
            </div>
          </div>
        </div>
      </main>

      {/* Fixed shortcut so returning to the overview never requires scrolling back up */}
      {section !== 'overview' && (
        <button
          type="button"
          onClick={function () { goTo('overview'); }}
          aria-label="Back to dashboard"
          className="fixed bottom-5 right-4 z-30 inline-flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-acid/40 bg-[#0D0E11]/95 px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-acid shadow-[0_18px_44px_-18px_rgba(0,0,0,0.95)] backdrop-blur transition-all duration-200 hover:-translate-y-0.5 hover:border-acid hover:bg-acid hover:text-black sm:bottom-6 sm:right-6"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Back to dashboard
        </button>
      )}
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
