import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  HardHat,
  Layers,
  MapPin,
  BarChart3,
  Menu,
  X,
  LogOut,
  Download,
  WifiOff,
  Wifi,
  LayoutDashboard,
  Search,
  Plus,
  Bell,
  HelpCircle,
  ChevronDown,
  Users,
  KeyRound,
  Settings,
  ShieldCheck,
  Briefcase,
  ClipboardList,
  FileSpreadsheet,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { authApi } from '../../api/apiservice';
import { Modal, FormField, Input, Button } from '../ui';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, iconSrc: '/fonts/icon/Dashboard vector.svg', exact: true },
  { to: '/projects', label: 'Projects', icon: Building2, iconSrc: '/fonts/icon/Project.svg' },
  { to: '/sites', label: 'Site Progress', icon: MapPin, iconSrc: '/fonts/icon/Site progress.svg' },
  { to: '/clients', label: 'Clients', icon: Briefcase, iconSrc: '/fonts/icon/Client vector.svg' },
  { to: '/subcontractors', label: 'Contractors', icon: HardHat, iconSrc: '/fonts/icon/Contractor.svg' },
  { to: '/work-orders', label: 'Work Orders', icon: ClipboardList },
  { to: '/maistry-slip', label: 'Maistry Slip', iconSrc: '/fonts/icon/Maistry Slip.svg', icon: FileSpreadsheet },
  { to: '/masters/subcontractor-types', label: 'Contractor Trade Master', icon: Layers },
  { to: '/reports/subcontracts', label: 'Reports & Analytics', icon: BarChart3, iconSrc: '/fonts/icon/Report.svg' },
  { to: '/users', label: 'User Management', icon: Users, iconSrc: '/fonts/icon/Authentication vector.svg', permission: 'users.manage' },
  { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck, iconSrc: '/fonts/icon/Roles.svg', permission: 'users.manage' },
  { to: '/settings', label: 'Settings', icon: Settings, iconSrc: '/fonts/icon/Setting icon vector.svg', permission: 'users.manage' },
];

function NavItemIcon({ item, isActive = false, onSolidActiveBg = true, className = 'h-8 w-8' }) {
  const isWhite = isActive && onSolidActiveBg;

  if (!item.iconSrc) {
    const FallbackIcon = item.icon;
    return <FallbackIcon className={`${className} shrink-0 p-1 ${isWhite ? 'text-white' : 'text-[#3669c5]'}`} />;
  }

  return (
    <img
      src={encodeURI(item.iconSrc)}
      alt=""
      aria-hidden="true"
      className={`${className} shrink-0 object-contain transition-all ${isWhite ? 'brightness-0 invert' : ''}`}
    />
  );
}

export default function AppShell() {
  const { user, company, logout, hasPermission } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('civil_erp_sidebar') === '1');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('civil_erp_sidebar', next ? '1' : '0');
      return next;
    });
  };
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: 1, title: 'Daily site report submitted', sub: 'Skyline Tower A · 10:15 AM', read: false },
    { id: 2, title: 'Work Order WO-SC-003 certified', sub: 'Metro Station P-14 · 09:30 AM', read: false },
    { id: 3, title: 'Subcontractor KYC pending', sub: 'Ramesh Yadav (Maistry) · Yesterday', read: false },
  ]);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setDrawerOpen(false);
    setQuickOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    navigate(`/projects`);
  };

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#F5F7FB] text-slate-900">
      {/* Desktop Crisp Collapsible White Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-white transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-14' : 'lg:w-56'
        }`}
      >
        <div className={`flex items-center ${sidebarCollapsed ? 'h-14 justify-center px-1.5' : 'h-15 justify-between px-3'}`}>
          <div className="flex items-center min-w-0">
            {sidebarCollapsed ? (
              <img src="/favicon.svg" alt="Civil ERP" className="h-8 w-8 shrink-0 rounded-lg object-contain bg-white" />
            ) : (
              <img src="/logo.svg" alt="Civil ERP" className="h-11 w-auto max-w-[162px] shrink-0 object-contain" />
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              onClick={toggleSidebar}
              title="Collapse sidebar"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center pt-2">
            <button
              onClick={toggleSidebar}
              title="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-0.5 px-2 py-3 overflow-y-auto">
          {NAV_ITEMS.filter((i) => !i.permission || hasPermission(i.permission)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              title={item.label}
              className={({ isActive }) =>
                `flex items-center rounded-lg py-1.5 text-sm font-medium transition-all ${
                  sidebarCollapsed ? 'justify-center px-1.5' : 'gap-2 px-2.5'
                } ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <NavItemIcon item={item} isActive={isActive} className="h-8 w-8" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-2.5 space-y-2">
          {!sidebarCollapsed && installPrompt && (
            <button
              onClick={handleInstall}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Download className="h-4 w-4" />
              Install PWA App
            </button>
          )}
          {!sidebarCollapsed && (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600">
                {online ? <Wifi className="h-3.5 w-3.5 text-emerald-500" /> : <WifiOff className="h-3.5 w-3.5 text-rose-500" />}
                {online ? 'Live Sync' : 'Offline'}
              </span>
              <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                {user?.role}
              </span>
            </div>
          )}
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between gap-2 px-1'}`}>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{user?.name}</p>
                <p className="truncate text-[11px] text-slate-400">{company?.company_name}</p>
              </div>
            )}
            <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-1' : 'gap-0.5'}`}>
              <button
                onClick={() => { setPwdOpen(true); setPwdMsg(''); setPwdForm({ current_password: '', new_password: '' }); }}
                title="Change Password"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                onClick={logout}
                title="Sign Out"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={() => setDrawerOpen(false)} />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
              <div className="flex items-center">
                <img src="/logo.svg" alt="Civil ERP" className="h-12 w-auto max-w-[200px] object-contain" />
              </div>
              <button onClick={() => setDrawerOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <NavItemIcon item={item} isActive={isActive} className="h-8 w-8" />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-slate-100 p-4">
              <div className="mb-3">
                <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
                <p className="text-[11px] text-slate-500">{company?.company_name}</p>
              </div>
              <button
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-50 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className={`flex min-w-0 flex-1 flex-col pb-20 lg:pb-0 transition-all duration-200 ${sidebarCollapsed ? 'lg:pl-14' : 'lg:pl-56'}`}>
        {/* Top Enterprise Header Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-3 sm:px-5 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 flex-1 max-w-xl">
            <button
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleGlobalSearch} className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search projects, sites, contractors, documents..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-12 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              <span className="hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                ⌘K
              </span>
            </form>
          </div>

          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                onClick={handleInstall}
                className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                <Download className="h-3.5 w-3.5" /> Install
              </button>
            )}

            <div className="relative">
              <button
                onClick={() => setQuickOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quick Create</span>
                <ChevronDown className="h-3 w-3 hidden sm:inline" />
              </button>
              {quickOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg z-40">
                  <button
                    onClick={() => navigate('/projects')}
                    className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    + New Project
                  </button>
                  <button
                    onClick={() => navigate('/sites/new')}
                    className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    + New Project Site
                  </button>
                  <button
                    onClick={() => navigate('/subcontractors')}
                    className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    + New Subcontractor
                  </button>
                </div>
              )}
            </div>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={() => { setNotifOpen((v) => !v); setProfileOpen(false); setQuickOpen(false); }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.filter((n) => !n.read).length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white">
                    {notifications.filter((n) => !n.read).length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-900">Notifications</span>
                    <button
                      onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}
                        className={`cursor-pointer rounded-lg p-2 text-xs transition-colors ${
                          n.read ? 'bg-white text-slate-500' : 'bg-blue-50/70 text-slate-900'
                        }`}
                      >
                        <p className="font-semibold">{n.title}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{n.sub}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => { setProfileOpen((v) => !v); setNotifOpen(false); setQuickOpen(false); }}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 hover:bg-slate-50"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                  {(user?.name || 'A').slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden md:inline text-xs font-semibold text-slate-800 max-w-[100px] truncate">
                  {(user?.name || 'Admin').split(' ')[0]}
                </span>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg z-40">
                  <div className="border-b border-slate-100 px-4 py-2">
                    <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
                    <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => { setProfileModalOpen(true); setProfileOpen(false); }}
                    className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    My Profile
                  </button>
                  <button
                    onClick={() => { setPwdOpen(true); setPwdMsg(''); setPwdForm({ current_password: '', new_password: '' }); setProfileOpen(false); }}
                    className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    Change Password
                  </button>
                  {hasPermission('users.manage') && (
                    <button
                      onClick={() => navigate('/settings')}
                      className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    >
                      Settings
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    onClick={logout}
                    className="block w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-sm pb-safe lg:hidden">
          {NAV_ITEMS.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center justify-center py-2 text-[10px] font-medium ${
                  isActive ? 'text-blue-600 font-semibold' : 'text-slate-500'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <NavItemIcon item={item} isActive={isActive} onSolidActiveBg={false} className="mb-0.5 h-7 w-7" />
                  <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <Modal isOpen={pwdOpen} onClose={() => setPwdOpen(false)} title="Change Password" maxWidth="max-w-md">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwdSaving(true);
              setPwdMsg('');
              try {
                await authApi.changePassword(pwdForm);
                setPwdMsg('Password changed successfully.');
                setPwdForm({ current_password: '', new_password: '' });
              } catch (err) {
                setPwdMsg(err.message || 'Failed to change password.');
              } finally {
                setPwdSaving(false);
              }
            }}
            className="space-y-3"
          >
            {pwdMsg && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                {pwdMsg}
              </div>
            )}
            <FormField label="Current Password" required>
              <Input
                type="password"
                value={pwdForm.current_password}
                onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                required
              />
            </FormField>
            <FormField label="New Password (min 6 chars)" required>
              <Input
                type="password"
                minLength={6}
                value={pwdForm.new_password}
                onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                required
              />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setPwdOpen(false)}>Close</Button>
              <Button type="submit" variant="primary" disabled={pwdSaving}>
                {pwdSaving ? 'Saving...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </Modal>

        <Modal isOpen={profileModalOpen} onClose={() => setProfileModalOpen(false)} title="My Profile" maxWidth="max-w-md">
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                {(user?.name || 'A').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{user?.name}</p>
                <p className="text-slate-500">{user?.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 p-3">
              <div><span className="text-slate-400 block">Role</span><strong className="uppercase">{user?.role}</strong></div>
              <div><span className="text-slate-400 block">Company</span><strong>{company?.company_name}</strong></div>
            </div>
            <div className="flex justify-end pt-1">
              <Button variant="secondary" onClick={() => setProfileModalOpen(false)}>Close</Button>
            </div>
          </div>
        </Modal>
      </div>
    </div>
  );
}
