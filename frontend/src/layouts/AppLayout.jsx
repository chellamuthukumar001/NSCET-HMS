import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  Menu, X, LogOut, KeyRound, ChevronDown, Calendar, PanelLeftClose, PanelLeftOpen,
  Search, ChevronRight, User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { navFor } from '../routes/navigation';
import NotificationBell from '../features/notifications/NotificationBell';
import { Avatar } from '../components/ui/Misc';
import { PageLoader } from '../components/ui/States';

function Sidebar({ user, collapsed = false, onToggleCollapse, onNavigate }) {
  const [filter, setFilter] = useState('');
  const groups = useMemo(() => navFor(user), [user]);
  const totalItems = useMemo(() => groups.reduce((n, g) => n + g.items.length, 0), [groups]);

  const visibleGroups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q || collapsed) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((i) => i.label.toLowerCase().includes(q) || g.group.toLowerCase().includes(q)),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, filter, collapsed]);

  return (
    <nav className="relative flex h-full flex-col select-none" aria-label="Main">
      {/* Subtle radial glow in top of sidebar */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top_left,rgba(56,189,248,0.18),transparent_70%)]"
        aria-hidden="true"
      />

      {/* Brand header */}
      <div className={clsx('relative z-10 flex items-center border-b border-white/10 py-3.5', collapsed ? 'justify-center px-2' : 'justify-between px-4')}>
        <Link to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-3 rounded-xl transition-opacity hover:opacity-90">
          <img
            src="/nscet-logo.png"
            alt="NSCET Logo"
            className="h-10 w-10 shrink-0 rounded-xl bg-white p-0.5 object-contain shadow-sm ring-1 ring-white/25"
          />
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold tracking-tight text-white">NSCET HMS</span>
              <span className="block truncate text-[11px] text-sky-200/80">Nadar Saraswathi CET</span>
            </span>
          )}
        </Link>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden cursor-pointer rounded-lg p-1.5 text-sky-200/75 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {onToggleCollapse && collapsed && (
        <div className="relative z-10 hidden justify-center border-b border-white/10 py-2 lg:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="cursor-pointer rounded-lg p-1.5 text-sky-200/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Quick navigation filter for large menus */}
      {!collapsed && totalItems > 8 && (
        <div className="relative z-10 px-3 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-200/60" aria-hidden />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter menu…"
              aria-label="Filter navigation"
              className="w-full rounded-xl border border-white/15 bg-white/10 py-1.5 pl-8 pr-7 text-xs text-white placeholder:text-sky-200/55 backdrop-blur-md transition focus:border-sky-300/45 focus:bg-white/15 focus:outline-none"
            />
            {filter && (
              <button
                type="button"
                onClick={() => setFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-sky-200/65 hover:text-white"
                aria-label="Clear filter"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable navigation groups */}
      <div className={clsx('thin-scrollbar relative z-10 flex-1 space-y-4 overflow-y-auto pb-6 pt-3.5', collapsed ? 'px-2' : 'px-3')}>
        {visibleGroups.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-sky-200/60">No menu item matches &ldquo;{filter}&rdquo;</p>
        ) : (
          visibleGroups.map((g, idx) => (
            <div key={g.group}>
              {!collapsed ? (
                <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-sky-200/55">
                  {g.group}
                </p>
              ) : (
                idx > 0 && <div className="mx-2 my-2 border-t border-white/10" aria-hidden />
              )}
              <ul className="space-y-0.5">
                {g.items.map((item) => (
                  <li key={`${item.to}${item.label}`}>
                    <NavLink
                      to={item.to}
                      end={item.end || item.to === '/attendance'}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        clsx(
                          'group relative flex items-center rounded-xl text-[13.5px] font-medium transition-all duration-150',
                          collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-2.5 py-2',
                          isActive
                            ? 'bg-white/16 text-white shadow-[0_4px_16px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-white/20 backdrop-blur-md'
                            : 'text-sky-100/75 hover:bg-white/10 hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !collapsed && (
                            <span
                              className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sky-400"
                              aria-hidden="true"
                            />
                          )}
                          <item.icon
                            className={clsx(
                              'h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                              isActive ? 'text-sky-300' : 'text-sky-200/75 group-hover:text-white',
                            )}
                            aria-hidden
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      {/* Resident / staff footer card */}
      <div className={clsx('relative z-10 border-t border-white/10', collapsed ? 'p-2' : 'p-3')}>
        <Link
          to="/profile"
          onClick={onNavigate}
          title={collapsed ? `${user.name} · ${user.roleLabel}` : undefined}
          className={clsx(
            'flex items-center rounded-xl border border-white/15 bg-white/10 backdrop-blur-md transition-colors hover:bg-white/16',
            collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-2',
          )}
        >
          <div className="relative shrink-0">
            <Avatar name={user.name} src={user.photoUrl} size="sm" className="bg-sky-400/20 text-white ring-white/25" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#102e59] bg-emerald-400" aria-hidden />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-sky-200/75">{user.roleLabel}</p>
            </div>
          )}
        </Link>
      </div>
    </nav>
  );
}

function QuickJumpModal({ open, onClose, user }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  const items = useMemo(
    () => navFor(user).flatMap((g) => g.items.map((it) => ({ ...it, group: g.group }))),
    [user],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)) : items;
  }, [items, query]);

  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20 sm:pt-24" role="dialog" aria-modal="true" aria-label="Quick navigation">
      <div className="animate-fade-in fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div className="animate-modal-in relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or module…"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                navigate(filtered[0].to);
                setQuery('');
                onClose();
              }
            }}
          />
          <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">ESC</kbd>
        </div>
        <ul className="thin-scrollbar max-h-80 divide-y divide-slate-100/80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-slate-500">No matching modules</li>
          ) : (
            filtered.map((item) => (
              <li key={`${item.to}${item.label}`}>
                <button
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setQuery('');
                    onClose();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#164b9a]">
                      <item.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-slate-800">{item.label}</span>
                      <span className="block text-[11px] text-slate-400">{item.group}</span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-300" aria-hidden />
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}

function UserMenu({ user, logout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex cursor-pointer items-center gap-2 rounded-xl border border-transparent p-1.5 pr-2.5 transition-colors hover:border-slate-200/80 hover:bg-slate-100/70"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={user.name} src={user.photoUrl} size="sm" />
        <span className="hidden text-left sm:block">
          <span className="block max-w-[10rem] truncate text-sm font-semibold text-slate-800">{user.name}</span>
          <span className="block text-[11px] text-slate-500">{user.roleLabel}</span>
        </span>
        <ChevronDown className={clsx('h-4 w-4 text-slate-400 transition-transform duration-150', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="animate-dropdown-in absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200/90 bg-white py-1.5 shadow-xl">
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <Avatar name={user.name} src={user.photoUrl} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <Link to="/profile" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50">
            <User className="h-4 w-4 text-slate-400" />My Profile &amp; Photo
          </Link>
          <Link to="/profile" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50">
            <KeyRound className="h-4 w-4 text-slate-400" />Change Password
          </Link>
          <div className="my-1 border-t border-slate-100" />
          <button type="button" role="menuitem" onClick={logout} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50">
            <LogOut className="h-4 w-4" />Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('hms_sidebar_collapsed') === '1'; } catch { return false; }
  });
  const [quickOpen, setQuickOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('hms_sidebar_collapsed', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

  const [todayLabel] = useState(() => new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));

  // Derive active module label for topbar context
  const activeRoute = (() => {
    const groups = navFor(user);
    for (const g of groups) {
      for (const item of g.items) {
        if (item.to === '/' && location.pathname === '/') return { group: g.group, label: item.label };
        if (item.to !== '/' && (location.pathname === item.to || location.pathname.startsWith(`${item.to}/`))) {
          return { group: g.group, label: item.label };
        }
      }
    }
    return null;
  })();

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#c8dbf2] via-[#dce9f8] to-[#c2d7f2]">
      {/* Unique layered NSCET logo watermark + blueprint + radial blue glass canvas */}
      <div className="dashboard-bg pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* Centered subtle NSCET college logo emblem watermark */}
        <div className="absolute inset-0 flex items-center justify-center lg:pl-48">
          <img
            src="/nscet-logo.png"
            alt=""
            className="h-[24rem] w-[24rem] object-contain opacity-[0.12] sm:h-[32rem] sm:w-[32rem] lg:h-[36rem] lg:w-[36rem]"
          />
        </div>
        {/* Crisp architectural dot-grid overlay */}
        <div
          className="absolute inset-0 opacity-45"
          style={{
            backgroundImage: 'radial-gradient(rgba(22, 75, 154, 0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        {/* Vivid sky & cobalt light orbs for glass refraction */}
        <div className="absolute -left-20 -top-24 h-[32rem] w-[32rem] rounded-full bg-sky-400/30 blur-3xl" />
        <div className="absolute right-[-5rem] top-10 h-[30rem] w-[30rem] rounded-full bg-blue-500/22 blur-3xl" />
        <div className="absolute bottom-[-8rem] left-1/3 h-[30rem] w-[30rem] rounded-full bg-cyan-300/30 blur-3xl" />
        <div className="absolute bottom-12 right-1/4 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      {/* Desktop frosted-glass sidebar */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-white/15 bg-gradient-to-b from-[#0b203e]/92 via-[#113364]/88 to-[#0d2448]/92 shadow-[6px_0_32px_-8px_rgba(10,25,52,0.45)] backdrop-blur-2xl transition-all duration-200 lg:block',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <Sidebar user={user} collapsed={collapsed} onToggleCollapse={toggleCollapse} />
      </aside>

      {/* Mobile slide-over glass drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-slate-900/45 backdrop-blur-xs" onClick={() => setMobileOpen(false)} aria-hidden />
          <aside className="animate-sidebar-in relative h-full w-72 max-w-[85vw] border-r border-white/15 bg-gradient-to-b from-[#0b203e]/94 via-[#113364]/90 to-[#0d2448]/94 shadow-2xl backdrop-blur-2xl">
            <button type="button" className="absolute right-3 top-4 z-20 cursor-pointer rounded-xl p-1.5 text-sky-100 transition-colors hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            <Sidebar user={user} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main app shell */}
      <div className={clsx('app-main-shell relative z-10 min-h-screen transition-[padding] duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between gap-3 border-b border-white/75 bg-white/65 px-4 shadow-[0_4px_24px_-6px_rgba(15,23,42,0.06)] backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button type="button" className="cursor-pointer rounded-xl p-2 text-slate-600 transition-colors hover:bg-white/70 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <img src="/nscet-logo.png" alt="NSCET Logo" className="h-7 w-7 rounded-lg bg-white p-0.5 object-contain shadow-2xs ring-1 ring-slate-200/70" />
              <span className="text-xs font-bold tracking-tight text-slate-900">NSCET HMS</span>
            </div>

            {/* Active section indicator */}
            {activeRoute && (
              <div className="hidden items-center gap-1.5 text-xs sm:flex">
                <span className="font-medium text-slate-500">{activeRoute.group}</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                <span className="rounded-lg border border-blue-200/60 bg-blue-50/80 px-2.5 py-1 font-semibold text-[#164b9a] backdrop-blur-sm">
                  {activeRoute.label}
                </span>
              </div>
            )}

            <span className="hidden items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600 backdrop-blur-sm xl:inline-flex">
              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              {todayLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="hidden cursor-pointer items-center gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-1.5 text-xs text-slate-500 shadow-2xs backdrop-blur-md transition hover:border-blue-200 hover:bg-white/95 hover:text-slate-700 md:inline-flex"
              aria-label="Quick navigation (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              <span>Quick jump…</span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">Ctrl K</kbd>
            </button>
            <NotificationBell />
            <UserMenu user={user} logout={logout} />
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
          <Suspense fallback={<PageLoader />}>
            <div key={location.pathname} className="animate-page-in">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>

      <QuickJumpModal open={quickOpen} onClose={() => setQuickOpen(false)} user={user} />
    </div>
  );
}
