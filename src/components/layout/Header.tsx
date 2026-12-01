import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sun, Moon, LogOut, Menu, Search, AlertTriangle, Clock, Calendar, User, Settings, Wifi, WifiOff, RefreshCw, Key } from 'lucide-react';
import { useThemeStore } from '../../stores/useThemeStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { confirmModal } from '../../stores/useConfirmStore';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { GlobalSearchModal } from '../common/GlobalSearchModal';
import { OfflineSyncModal } from '../pos/OfflineSyncModal';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import { Can } from '../common/Can';
import { useOfflineSync } from '../../services/offline/offlineSync.service';
import { apiClient } from '../../services/api.client';

interface HeaderProps {
  onToggleSidebar: () => void;
  isCollapsed: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar, isCollapsed }) => {
  const { isDarkMode, toggleTheme } = useThemeStore();
  const { user, logout } = useAuthStore();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  const { isOnline, pendingCount, isSyncing } = useOfflineSync();

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Real-time live date and time ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedDate = currentDateTime.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: ENV.DEFAULT_TIMEZONE
  });

  const formattedTime = currentDateTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: ENV.DEFAULT_TIMEZONE
  });

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Low stock alert query (only poll if user has reports.view_inventory privilege)
  const canViewInventory = Boolean(
    user?.roles?.includes('SUPER_ADMIN') ||
    user?.permissions?.includes('reports.view_inventory')
  );

  const canViewReports = Boolean(
    user?.roles?.includes('SUPER_ADMIN') ||
    user?.permissions?.includes('reports.view_inventory') ||
    user?.permissions?.includes('reports.view_sales')
  );

  const { data: lowStockData } = useQuery({
    queryKey: ['header-low-stock'],
    enabled: canViewInventory,
    queryFn: async () => {
      try {
        return await apiClient.get('/reports/low-stock');
      } catch (err) {
        return null;
      }
    },
    refetchInterval: 1000 * 60 // Refresh every minute
  });

  const lowStockCount = canViewInventory ? (lowStockData?.items?.length || 0) : 0;

  const handleLogout = async () => {
    setIsProfileOpen(false);
    const confirmed = await confirmModal({
      title: 'Sign Out Confirmation',
      message: `Are you sure you want to sign out of ${useSettingsStore.getState().settings.PHARMACY_NAME || ENV.APP_NAME} POS?\nYour active session will be securely closed.`,
      confirmText: 'Yes, Sign Out',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (confirmed) {
      logout();
      toast.info('You have been signed out successfully.');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-6 flex items-center justify-between">
        {/* Left controls */}
        <div className="flex items-center gap-4">
          <button
            onClick={onToggleSidebar}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Live Date & Time Display */}
          <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-xs shadow-2xs">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <Calendar className="w-3.5 h-3.5 text-primary-500" />
              <span>{formattedDate}</span>
            </div>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              <span>{formattedTime}</span>
            </div>
          </div>

          {/* Low Stock Pill (DOC-03 Line 44) */}
          {lowStockCount > 0 && (
            <Link
              to={canViewReports ? '/reports' : '/inventory/batches'}
              className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all shadow-sm"
              title="Click to view Low Stock Reorder Alerts"
            >
              <AlertTriangle className="w-3.5 h-3.5 animate-bounce" />
              <span>{lowStockCount} Low Stock</span>
            </Link>
          )}
        </div>

        {/* Center / Global Search Trigger (Ctrl+K) */}
        <div className="flex-1 max-w-md mx-4 hidden lg:block">
          <button
            onClick={() => setIsSearchOpen(true)}
            className="w-full flex items-center justify-between px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 rounded-xl text-xs transition-colors border border-slate-200/60 dark:border-slate-700/60"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400" />
              <span>Search medicines, brands, barcodes...</span>
            </div>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-xs">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-3">
          {/* Offline / Online Network Sync Indicator */}
          <button
            onClick={() => setIsOfflineModalOpen(true)}
            className={`px-2.5 py-1 text-xs rounded-xl font-bold flex items-center gap-1.5 transition-all border ${
              !isOnline
                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 animate-pulse'
                : pendingCount > 0
                ? 'bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-700'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
            }`}
            title="System Connection & Offline Sync Manager"
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span className="hidden sm:inline">Offline Mode</span>
                {pendingCount > 0 && <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded-full">{pendingCount}</span>}
              </>
            ) : pendingCount > 0 ? (
              <>
                <RefreshCw className={`w-3.5 h-3.5 text-sky-600 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isSyncing ? 'Syncing...' : `${pendingCount} Offline Bill(s)`}</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden sm:inline">Online</span>
              </>
            )}
          </button>

          {/* Mobile search button */}
          <button
            onClick={() => setIsSearchOpen(true)}
            className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Search (Ctrl+K)"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Dark Mode Switcher */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Toggle Theme"
          >
            {isDarkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-slate-600" />}
          </button>

          {/* Profile Picture */}
          <div ref={profileDropdownRef} className="relative pl-3 border-l border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setIsProfileOpen((prev) => !prev)}
              className="relative flex items-center focus:outline-none group rounded-full"
              title={user?.fullName || 'User Profile'}
            >
              <div className="w-10 h-10 rounded-full ring-2 ring-emerald-500/30 group-hover:ring-emerald-500 transition-all overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center shadow-xs">
                {imgError ? (
                  <div className="w-full h-full bg-gradient-to-tr from-emerald-600 to-teal-400 text-white font-bold flex items-center justify-center text-sm">
                    {user?.fullName
                      ? user.fullName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()
                      : 'SA'}
                  </div>
                ) : (
                  <img
                    src={ENV.DEFAULT_AVATAR_URL}
                    alt={user?.fullName || 'Profile Picture'}
                    className="w-full h-full object-cover"
                    onError={() => setImgError(true)}
                  />
                )}
              </div>
              {/* Online status indicator */}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"></span>
            </button>

            {/* Profile Dropdown Menu */}
            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50">
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-700/60">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {user?.fullName || 'Staff User'}
                  </p>
                  <p className="text-xs text-slate-400 truncate">{user?.email || 'user@pharmasys.lk'}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 uppercase tracking-wider">
                    {user?.roles?.[0] || 'STAFF'}
                  </span>
                </div>
                <div className="py-1">
                  <Can do="users.manage">
                    <Link
                      to="/admin/staff"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Staff & Roles</span>
                    </Link>
                  </Can>
                  <Can do="settings.manage">
                    <Link
                      to="/admin/settings"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      <span>System Settings</span>
                    </Link>
                  </Can>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      setIsChangePasswordOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 text-left transition-colors"
                  >
                    <Key className="w-4 h-4 text-slate-400" />
                    <span>Change Password</span>
                  </button>
                </div>
                <div className="pt-1 border-t border-slate-100 dark:border-slate-700/60">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Quick Search Overlay Modal */}
      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* Change Password Modal */}
      <ChangePasswordModal isOpen={isChangePasswordOpen} onClose={() => setIsChangePasswordOpen(false)} />

      {/* Global Offline Status & Sync Modal */}
      <OfflineSyncModal isOpen={isOfflineModalOpen} onClose={() => setIsOfflineModalOpen(false)} />
    </>
  );
};

