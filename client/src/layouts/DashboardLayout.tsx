import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  X
} from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { NAV_ITEMS, NavItem } from '@/constants/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { clinicalService } from '@/services/clinical.service';
import { cn } from '@/utils/cn';
import { formatDateTime, getInitials } from '@/utils/formatters';

export const DashboardLayout: React.FC = () => {
  const { user, hasPermission, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setQuickSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (quickSearchOpen) {
      window.setTimeout(() => quickInputRef.current?.focus(), 40);
    } else {
      setQuickQuery('');
    }
  }, [quickSearchOpen]);

  const notifQuery = useQuery({
    queryKey: ['notifications-header'],
    queryFn: () => clinicalService.listNotifications({ limit: 8 }),
    enabled: Boolean(user),
    refetchInterval: 30_000
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => clinicalService.markNotificationRead(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications-header'] })
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => clinicalService.markAllNotificationsRead(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications-header'] })
  });

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => item.enabled && (!item.permission || hasPermission(item.permission))
      ),
    [hasPermission]
  );

  const visibleNavGroups = useMemo(() => {
    const groups: Record<string, NavItem[]> = {};
    for (const item of visibleNavItems) {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    }
    return Object.entries(groups);
  }, [visibleNavItems]);

  const quickSearchResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return visibleNavItems;
    return visibleNavItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
    );
  }, [quickQuery, visibleNavItems]);

  const breadcrumbs = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean);
    return segments.map((seg, idx) => ({
      label: seg
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      path: '/' + segments.slice(0, idx + 1).join('/')
    }));
  }, [location.pathname]);

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    toast.info('Signed out', 'Your session has been securely ended.');
    navigate('/login');
  };

  const isPatient = user?.roleCode === 'PATIENT';
  const PATIENT_GROUP_LABELS: Record<string, string> = {
    Overview: 'Overview',
    Clinical: 'My Health',
    Operations: 'Hospital Services',
    Administration: 'Account'
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col bg-navy-900 text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-navy-800 px-4">
        <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-clinical-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <p className="font-display text-base font-bold leading-tight text-white">
                MetroCare HMS
              </p>
              <p className="text-[11px] font-medium text-navy-200">
                {isPatient ? 'Patient Care Portal' : 'Hospital Operations'}
              </p>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="hidden rounded-lg p-1.5 text-navy-200 hover:bg-navy-800 hover:text-white lg:inline-flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-navy-200 hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        {visibleNavGroups.map(([groupName, items]) => (
          <div key={groupName}>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-navy-300">
                {isPatient ? PATIENT_GROUP_LABELS[groupName] ?? groupName : groupName}
              </p>
            )}
            <div className="space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                        collapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-clinical-600/20 text-white ring-1 ring-inset ring-clinical-500/35'
                          : 'text-navy-100 hover:bg-navy-800 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!collapsed && user && (
        <div className="border-t border-navy-800 p-4">
          <div className="rounded-lg bg-navy-800/70 p-3">
            <p className="truncate text-xs font-semibold text-white">
              {user.firstName} {user.lastName}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-clinical-200">{user.roleName}</p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'no-print hidden shrink-0 border-r border-navy-800 transition-all duration-200 lg:block',
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{renderSidebarContent(false)}</div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm truncate">
              <Link to="/dashboard" className="font-medium text-slate-500 hover:text-navy-900">
                {isPatient ? 'Patient Portal' : 'HMS'}
              </Link>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.path}>
                  <span className="text-slate-300">/</span>
                  {idx === breadcrumbs.length - 1 ? (
                    <span className="truncate font-semibold text-navy-900">{crumb.label}</span>
                  ) : (
                    <Link
                      to={crumb.path}
                      className="truncate text-slate-500 hover:text-navy-900"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {/* Mobile Quick Search Icon */}
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              aria-label="Open quick search"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 md:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Role-Aware Quick Search (Ctrl+K) */}
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              aria-label="Quick search navigation"
              className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-500 transition-colors hover:border-clinical-500/40 hover:bg-white hover:text-navy-900 md:inline-flex"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>Quick jump...</span>
              <kbd className="ml-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                Ctrl K
              </kbd>
            </button>

            {user && (
              <Badge variant="clinical" className="hidden sm:inline-flex">
                {user.roleName}
              </Badge>
            )}

            {/* Live In-App Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {(notifQuery.data?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
                    {notifQuery.data!.unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-modal">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                        Notifications
                      </p>
                      {(notifQuery.data?.unreadCount ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          className="text-xs font-medium text-clinical-700 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                      {(notifQuery.data?.items ?? []).length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-slate-500">
                          You are all caught up.
                        </p>
                      ) : (
                        notifQuery.data!.items.map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markReadMutation.mutate(n._id);
                            }}
                            className={cn(
                              'block w-full px-4 py-3 text-left text-xs transition-colors hover:bg-slate-50',
                              !n.isRead && 'bg-sky-50/50'
                            )}
                          >
                            <p className="font-semibold text-slate-900">{n.title}</p>
                            <p className="mt-0.5 text-slate-600">{n.message}</p>
                            <p className="mt-1 text-[10px] text-slate-400">
                              {formatDateTime(n.createdAt)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">
                  {getInitials(user?.firstName, user?.lastName)}
                </span>
                <span className="hidden max-w-[140px] truncate text-sm font-medium text-slate-800 md:block">
                  {user?.firstName} {user?.lastName}
                </span>
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-modal">
                    <div className="border-b border-slate-100 px-4 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {user?.firstName} {user?.lastName}
                      </p>
                      <p className="truncate text-xs text-slate-500">{user?.email}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Settings className="h-4 w-4 text-slate-400" />
                      <span>Profile & Security</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Role-Aware Quick Search Command Modal */}
      {quickSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-navy-950/50 p-4 pt-20 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation search"
        >
          <div className="fixed inset-0" onClick={() => setQuickSearchOpen(false)} />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-modal">
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 text-clinical-600" />
              <input
                ref={quickInputRef}
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickSearchResults[0]) {
                    navigate(quickSearchResults[0].path);
                    setQuickSearchOpen(false);
                  }
                }}
                placeholder="Jump to Appointments, Doctors, Billing, Lab, Reports..."
                className="flex-1 bg-transparent text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickSearchOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                aria-label="Close quick search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {quickSearchResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No accessible pages match &ldquo;{quickQuery}&rdquo;.
                </p>
              ) : (
                quickSearchResults.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        navigate(item.path);
                        setQuickSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-clinical-50 hover:text-clinical-700"
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 text-clinical-600" />
                        <span className="font-medium text-navy-900">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span>{isPatient ? PATIENT_GROUP_LABELS[item.group] ?? item.group : item.group}</span>
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
