import Logo from '../components/Logo.jsx';

// One line icon per dashboard section (24x24 viewBox, stroked with currentColor).
const ITEMS = [
  { key: 'overview', label: 'Overview', icon: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z' },
  { key: 'projects', label: 'Projects', icon: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  { key: 'skills', label: 'Skills', icon: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5' },
  { key: 'experience', label: 'Experience', icon: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16' },
  { key: 'posts', label: 'Blog', icon: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7' },
  { key: 'testimonials', label: 'Testimonials', icon: 'M21 11.5a4.5 4.5 0 0 1-4.5 4.5H10l-5 3v-3H6.5A4.5 4.5 0 0 1 2 11.5v-3A4.5 4.5 0 0 1 6.5 4h10A4.5 4.5 0 0 1 21 8.5z' },
  { key: 'inbox', label: 'Contact Inbox', icon: 'M3 12l3-7h12l3 7v7H3zM3 12h5l1 3h6l1-3h5' },
  { key: 'appointments', label: 'Appointments', icon: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h3M13 14h3M8 18h3' },
  { key: 'chat', label: 'Live Chat', icon: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z' },
  { key: 'analytics', label: 'Visitor Analytics', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { key: 'notifications', label: 'Notifications', icon: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10 21h4' },
  { key: 'media', label: 'Media Library', icon: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01' },
  { key: 'resume', label: 'Resume', icon: 'M6 3h9l4 4v14H6zM12 11v6M9 14l3 3 3-3' },
  { key: 'settings', label: 'Website Settings', icon: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M14 4v4M6 10v4M12 16v4' },
  { key: 'security', label: 'Security & Account', icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4' },
];

const GROUPS = [
  { label: 'Workspace', keys: ['overview', 'projects', 'skills', 'experience', 'posts', 'testimonials'] },
  { label: 'Engagement', keys: ['inbox', 'appointments', 'chat', 'analytics', 'notifications'] },
  { label: 'System', keys: ['media', 'resume', 'settings', 'security'] },
];

export { ITEMS };

export default function AdminSidebar({ active, onSelect, onLogout, settings, badges = {} }) {
  const name = settings && settings.fullName ? settings.fullName : 'Admin';
  const byKey = {};
  ITEMS.forEach(function (item) { byKey[item.key] = item; });
  let navIndex = 0;

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-[#0B0B0D]/95 px-4 py-5 backdrop-blur-xl lg:flex">
      {/* Brand */}
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/12 bg-white/[0.04] shadow-card">
          <Logo showWordmark={false} size={26} />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-white">{name}</p>
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">Admin console</p>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Dashboard sections" className="mt-5 flex flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
        {GROUPS.map(function (group) {
          const groupItems = group.keys.map(function (key) { return byKey[key]; }).filter(Boolean);
          if (!groupItems.length) return null;
          return (
            <div key={group.label} className="mb-3">
              <p className="mb-1.5 px-3 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-600">{group.label}</p>
              <div className="space-y-0.5">
                {groupItems.map(function (item) {
                  const isActive = active === item.key;
                  const count = Number(badges[item.key]) || 0;
                  const delay = navIndex * 16;
                  navIndex += 1;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={function () { onSelect(item.key); }}
                      style={{ animationDelay: delay + 'ms' }}
                      className={
                        'dash-nav-item group flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-[12.5px] transition-all duration-200 ' +
                        (isActive
                          ? 'border-white bg-white font-semibold text-black shadow-[0_10px_24px_-16px_rgba(255,255,255,0.6)]'
                          : 'border-transparent text-lightgrey hover:bg-white/[0.05] hover:text-white')
                      }
                    >
                      <span className={'grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors ' + (isActive ? 'bg-black/10 text-black' : 'bg-white/[0.04] text-lightgrey group-hover:bg-white/[0.08] group-hover:text-white')}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d={item.icon} />
                        </svg>
                      </span>
                      <span className="flex-1 truncate">{item.label}</span>
                      {count > 0 && (
                        <span className={'grid h-5 min-w-5 place-items-center rounded-full px-1.5 font-mono text-[10px] font-semibold ' + (isActive ? 'bg-black text-white' : 'bg-white text-black')}>
                          {count > 99 ? '99+' : count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer actions */}
      <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
        <a href="/" target="_blank" rel="noreferrer" className="btn-secondary w-full">
          View live site &#8599;
        </a>
        <button type="button" onClick={onLogout} className="btn-ghost w-full">
          Log out
        </button>
      </div>
    </aside>
  );
}
