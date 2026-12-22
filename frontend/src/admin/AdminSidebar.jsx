import Logo from '../components/Logo.jsx';

// One line icon per dashboard section (24x24 viewBox, stroked with currentColor).
const ITEMS = [
  { key: 'overview', label: 'Dashboard', icon: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z' },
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
  { key: 'settings', label: 'Settings', icon: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M14 4v4M6 10v4M12 16v4' },
  { key: 'security', label: 'Security & Account', icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4' },
];

const GROUPS = [
  { label: 'Main menu', keys: ['overview', 'projects', 'skills', 'experience', 'posts', 'testimonials'] },
  { label: 'Management', keys: ['inbox', 'appointments', 'chat', 'analytics', 'notifications', 'media', 'resume'] },
];

const FOOTER_KEYS = ['settings', 'security'];

export { ITEMS };

function NavButton({ item, isActive, count, delay, onSelect }) {
  return (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      onClick={function () { onSelect(item.key); }}
      style={{ animationDelay: delay + 'ms' }}
      className={
        'dash-nav-item group flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-[12.5px] transition-all duration-200 ' +
        (isActive
          ? 'border-[#5B5BF6]/35 bg-[#5B5BF6]/[0.16] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_12px_26px_-18px_rgba(91,91,246,0.85)]'
          : 'border-transparent text-lightgrey hover:bg-white/[0.045] hover:text-white')
      }
    >
      <span
        className={
          'grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors ' +
          (isActive
            ? 'bg-[#5B5BF6] text-white shadow-[0_6px_14px_-8px_rgba(91,91,246,0.9)]'
            : 'bg-white/[0.04] text-lightgrey group-hover:bg-white/[0.08] group-hover:text-white')
        }
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={item.icon} />
        </svg>
      </span>
      <span className="flex-1 truncate">{item.label}</span>
      {count > 0 && (
        <span
          className={
            'grid h-5 min-w-5 place-items-center rounded-full px-1.5 font-mono text-[10px] font-semibold ' +
            (isActive ? 'bg-[#5B5BF6] text-white' : 'bg-white/[0.08] text-neutral-200')
          }
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}

export default function AdminSidebar({ active, onSelect, onLogout, settings, badges = {} }) {
  const name = settings && settings.fullName ? settings.fullName : 'Admin';
  const byKey = {};
  ITEMS.forEach(function (item) { byKey[item.key] = item; });
  let navIndex = 0;

  function renderItem(key) {
    const item = byKey[key];
    if (!item) return null;
    const delay = navIndex * 16;
    navIndex += 1;
    return (
      <NavButton
        key={item.key}
        item={item}
        isActive={active === item.key}
        count={Number(badges[item.key]) || 0}
        delay={delay}
        onSelect={onSelect}
      />
    );
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-white/[0.06] bg-[#0B0D14]/95 px-4 py-5 backdrop-blur-xl lg:flex">
      {/* Brand */}
      <div className="flex items-center gap-3 px-1.5 py-1">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#5B5BF6] to-[#3B3BC9] shadow-[0_12px_26px_-14px_rgba(91,91,246,0.95)]">
          <Logo showWordmark={false} size={26} accentClass="text-[#C7D2FE]" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold tracking-tight text-white">Portfolio<span className="text-[#818CF8]">Admin</span></p>
          <p className="truncate font-mono text-[9px] uppercase tracking-[0.18em] text-lightgrey">{name}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Dashboard sections" className="mt-6 flex flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
        {GROUPS.map(function (group) {
          const groupItems = group.keys.map(function (key) { return byKey[key]; }).filter(Boolean);
          if (!groupItems.length) return null;
          return (
            <div key={group.label} className="mb-5">
              <p className="mb-2 px-2.5 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">{group.label}</p>
              <div className="space-y-0.5">
                {group.keys.map(renderItem)}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer actions */}
      <div className="mt-3 border-t border-white/[0.07] pt-4">
        <div className="mb-3 space-y-0.5">
          {FOOTER_KEYS.map(renderItem)}
        </div>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-lightgrey transition-colors hover:bg-white/[0.045] hover:text-white"
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/[0.04] text-lightgrey group-hover:bg-white/[0.08] group-hover:text-white">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 17L17 7M9 7h8v8" />
            </svg>
          </span>
          <span className="flex-1 truncate">View live site</span>
        </a>
        <button
          type="button"
          onClick={onLogout}
          className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-lightgrey transition-colors hover:bg-white/[0.045] hover:text-white"
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/[0.04] text-lightgrey group-hover:bg-white/[0.08] group-hover:text-white">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
            </svg>
          </span>
          <span className="flex-1 truncate">Log out</span>
        </button>
      </div>
    </aside>
  );
}
