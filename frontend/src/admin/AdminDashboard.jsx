import { useEffect, useState } from 'react';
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

  // After a settings save, refresh the copy the top bar and other panels read.
  function onSettingsChange(updated) {
    if (updated) setSettings(updated);
  }

  return (
    <div className="relative flex min-h-screen bg-slate">
      <div aria-hidden="true" className="pointer-events-none fixed -right-40 -top-40 -z-0 h-[420px] w-[420px] rounded-full bg-teal/10 blur-[130px]" />
      <div aria-hidden="true" className="pointer-events-none fixed -left-44 bottom-0 -z-0 h-[380px] w-[380px] rounded-full bg-mint/60 blur-[120px]" />

      <AdminSidebar active={section} onSelect={setSection} onLogout={logout} settings={settings} badges={badges} />
      <ToastStack onNavigate={setSection} />

      <main className="relative z-10 min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        {/* Phones and tablets: the sidebar is replaced by a dropdown */}
        <div className="mb-6 flex items-center gap-3 lg:hidden">
          <select
            aria-label="Dashboard section"
            value={section}
            onChange={function (e) { setSection(e.target.value); }}
            className="input min-w-0 flex-1 py-2.5 font-mono text-xs"
          >
            {ITEMS.map(function (item) {
              const count = badges[item.key];
              return <option key={item.key} value={item.key}>{item.label}{count > 0 ? ' (' + count + ')' : ''}</option>;
            })}
          </select>
          <button type="button" onClick={logout} className="btn-secondary shrink-0">Log out</button>
        </div>

        <div className={section === 'analytics' || section === 'appointments' ? 'max-w-7xl' : 'max-w-6xl'}>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Admin dashboard</p>
              <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-whitish sm:text-3xl">{current ? current.label : ''}</h1>
            </div>
            <p
              className={
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[10px] ' +
                (live.connected
                  ? 'border-teal/20 bg-mint-soft/70 text-teal-deep'
                  : 'border-warning/25 bg-warning/5 text-warning')
              }
            >
              <span className={'h-1.5 w-1.5 rounded-full ' + (live.connected ? 'bg-teal' : 'animate-pulse bg-warning')} aria-hidden="true" />
              {live.connected ? 'Realtime connected' : 'Realtime reconnecting...'}
            </p>
          </div>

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
