import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { apiClient } from '../../services/api.client';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCashSessionStore } from '../../stores/useCashSessionStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { CashSession } from '../../types';

export const AppLayout: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const location = useLocation();
  const isPosTerminal = location.pathname === '/pos';
  const { setActiveSession } = useCashSessionStore();

  // Load pharmacy settings & active cash session status on mount
  useEffect(() => {
    useSettingsStore.getState().loadSettings();

    const user = useAuthStore.getState().user;
    const canAccessCashSessions = Boolean(
      user?.roles?.includes('SUPER_ADMIN') ||
      user?.permissions?.includes('cash_register.open_close')
    );

    if (canAccessCashSessions) {
      apiClient
        .get<CashSession>('/cash-sessions/active')
        .then((data) => setActiveSession(data))
        .catch(() => setActiveSession(null));
    }
  }, [setActiveSession]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Sidebar Navigation */}
      <Sidebar isCollapsed={isCollapsed} />

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          isCollapsed ? 'ml-20' : 'ml-64'
        }`}
      >
        {/* Top Navbar */}
        <Header
          onToggleSidebar={() => setIsCollapsed(!isCollapsed)}
          isCollapsed={isCollapsed}
        />

        {/* Content Body */}
        <main className={`flex-1 ${isPosTerminal ? 'p-0 overflow-hidden' : 'p-6'}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

