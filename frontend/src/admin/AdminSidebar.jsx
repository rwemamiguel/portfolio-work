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

export { ITEMS };

export default function AdminSidebar({ active, onSelect, onLogout, settings, badges = {} }) {
  const name = settings && settings.fullName ? settings.fullName : 'Admin';

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-secondgrey/70 bg-white/80 px-4 py-5 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-3 rounded-2xl border border-teal/10 bg-mint-soft/50 px-3 py-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-teal/15 bg-white shadow-card">
          <Logo showWordmark={false} size={26} />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-whitish">{name}</p>
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">Admin console</p>
        </div>
      </div>

      <nav aria-label="Dashboard sections" className="mt-5 flex flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
        {ITEMS.map(function (item) {
          const isActive = active === item.key;
          const count = Number(badges[item.key]) || 0;
          return (
            <button
              key={item.key}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={function () { onSelect(item.key); }}
              className={
                'group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[13px] transition-all duration-200 ' +
                (isActive
                  ? 'border-teal/20 bg-mint-soft font-medium text-teal-deep shadow-[0_8px_20px_-18px_rgba(13,148,136,0.8)]'
                  : 'border-transparent text-lightgrey hover:bg-mint-soft/50 hover:text-whitish')
              }
            >
              <span className={'grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-colors ' + (isActive ? 'bg-white text-teal-deep shadow-card' : 'bg-surface-0/70 text-lightgrey group-hover:bg-white group-hover:text-teal-deep')}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={item.icon} />
                </svg>
              </span>
              <span className="flex-1 truncate">{item.label}</span>
              {count > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-teal px-1.5 font-mono text-[10px] font-semibold text-white">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-4 space-y-2 border-t border-secondgrey/70 pt-4">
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
