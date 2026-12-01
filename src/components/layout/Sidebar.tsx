import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Pill,
  Layers,
  Truck,
  Receipt,
  Users,
  DollarSign,
  BarChart3,
  Settings,
  ShieldCheck,
  AlertTriangle,
  LogOut,
  FolderTree,
  MessageSquare,
  QrCode,
  FileText,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { Can } from '../common/Can';
import { BrandLogo } from '../common/BrandLogo';
import { useAuthStore } from '../../stores/useAuthStore';
import { confirmModal } from '../../stores/useConfirmStore';
import { toast } from '../../stores/useToastStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { ENV } from '../../config/env';

interface SubItem {
  label: string;
  path: string;
  icon: any;
  perm: string;
}

interface NavItem {
  label: string;
  path: string;
  icon: any;
  perm: string;
  highlight?: boolean;
  subItems?: SubItem[];
}

interface SidebarProps {
  isCollapsed: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed }) => {
  const { user, logout } = useAuthStore();
  const { settings } = useSettingsStore();
  const location = useLocation();

  const handleLogout = async () => {
    const confirmed = await confirmModal({
      title: 'Sign Out Confirmation',
      message: `Are you sure you want to sign out of ${settings.PHARMACY_NAME || ENV.APP_NAME} POS?\nYour active session will be securely closed.`,
      confirmText: 'Yes, Sign Out',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (confirmed) {
      logout();
      toast.info('You have been signed out successfully.');
    }
  };

  // State to track open sub-menus
  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>({
    '/medicines': true,
    '/inventory/batches': true,
    '/sales/invoices': true,
    '/customers': true
  });

  // Automatically keep parent open if currently on that route
  useEffect(() => {
    if (location.pathname.startsWith('/medicines')) {
      setOpenSubmenus((prev) => ({ ...prev, '/medicines': true }));
    }
    if (location.pathname.startsWith('/inventory')) {
      setOpenSubmenus((prev) => ({ ...prev, '/inventory/batches': true }));
    }
    if (location.pathname.startsWith('/sales') || location.pathname.startsWith('/finance')) {
      setOpenSubmenus((prev) => ({ ...prev, '/sales/invoices': true }));
    }
    if (location.pathname.startsWith('/customers') || location.pathname.startsWith('/whatsapp')) {
      setOpenSubmenus((prev) => ({ ...prev, '/customers': true }));
    }
  }, [location.pathname]);

  const toggleSubmenu = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpenSubmenus((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const navItems: NavItem[] = [
    {
      label: 'POS Terminal',
      path: '/pos',
      icon: ShoppingCart,
      highlight: true,
      perm: 'sales.create'
    },
    {
      label: 'Dashboard',
      path: '/dashboard',
      icon: LayoutDashboard,
      perm: 'sales.view_all,reports.view_sales,medicines.view'
    },
    {
      label: 'Medicines',
      path: '/medicines',
      icon: Pill,
      perm: 'medicines.view',
      subItems: [
        {
          label: 'Classification & Units',
          path: '/medicines/classification',
          icon: FolderTree,
          perm: 'medicines.view'
        }
      ]
    },
    {
      label: 'Batches & Stock',
      path: '/inventory/batches',
      icon: Layers,
      perm: 'batches.view',
      subItems: [
        {
          label: 'Expiry Watch',
          path: '/inventory/expiry-watch',
          icon: AlertTriangle,
          perm: 'batches.view'
        }
      ]
    },
    {
      label: 'Prescriptions',
      path: '/prescriptions',
      icon: FileText,
      perm: 'prescriptions.view'
    },
    {
      label: 'Procurement (GRN)',
      path: '/purchases/grn',
      icon: Truck,
      perm: 'purchases.view'
    },
    {
      label: 'Invoices',
      path: '/sales/invoices',
      icon: Receipt,
      perm: 'sales.view_all'
    },
    {
      label: 'Cash Sessions',
      path: '/finance/cash-sessions',
      icon: DollarSign,
      perm: 'cash_register.open_close'
    },
    {
      label: 'Customers',
      path: '/customers',
      icon: Users,
      perm: 'customers.view',
      subItems: [
        {
          label: 'WhatsApp',
          path: '/whatsapp',
          icon: MessageSquare,
          perm: 'customers.view'
        }
      ]
    },
    {
      label: 'Staff & Roles',
      path: '/admin/staff',
      icon: ShieldCheck,
      perm: 'users.manage'
    },
    {
      label: 'Reports & P&L',
      path: '/reports',
      icon: BarChart3,
      perm: 'reports.view_sales'
    },
    {
      label: 'QR Generator',
      path: '/admin/qr-generator',
      icon: QrCode,
      perm: 'settings.manage'
    },
    {
      label: 'Settings',
      path: '/admin/settings',
      icon: Settings,
      perm: 'settings.manage'
    }
  ];

  return (
    <aside
      className={`fixed left-0 top-0 z-40 h-screen transition-all duration-300 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center p-1 shadow-sm shrink-0">
          <BrandLogo className="w-full h-full" alt={settings.PHARMACY_NAME || ENV.APP_NAME} />
        </div>
        {!isCollapsed && (
          <div className="min-w-0">
            <h1 className="font-bold text-base text-slate-900 dark:text-white leading-tight truncate">
              {settings.PHARMACY_NAME || ENV.APP_NAME}
            </h1>
            <p className="text-xs text-slate-400">{ENV.APP_EDITION}</p>
          </div>
        )}
      </div>

      {/* Nav Menu */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const hasSub = item.subItems && item.subItems.length > 0;
          const isSubOpen = openSubmenus[item.path] ?? false;
          const isParentActive =
            location.pathname === item.path ||
            (hasSub && item.subItems?.some((sub) => location.pathname === sub.path));

          return (
            <Can key={item.path} do={item.perm}>
              <div>
                <div className="flex items-center gap-1">
                  <NavLink
                    to={item.path}
                    end={hasSub ? true : false}
                    className={({ isActive }) =>
                      `flex-1 flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all min-w-0 ${
                        isActive
                          ? item.highlight
                            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-semibold'
                          : isParentActive && !item.highlight
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50/50 dark:bg-emerald-950/20'
                          : item.highlight
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                      }`
                    }
                    title={isCollapsed ? item.label : undefined}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <item.icon className="w-5 h-5 flex-shrink-0" />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                  </NavLink>

                  {!isCollapsed && hasSub && (
                    <button
                      type="button"
                      onClick={(e) => toggleSubmenu(item.path, e)}
                      className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                      title={isSubOpen ? 'Collapse sub-menu' : 'Expand sub-menu'}
                    >
                      {isSubOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Sub-items rendering */}
                {hasSub && !isCollapsed && isSubOpen && (
                  <div className="ml-5 pl-3 border-l-2 border-slate-100 dark:border-slate-800 space-y-1 my-1">
                    {item.subItems?.map((sub) => (
                      <Can key={sub.path} do={sub.perm}>
                        <NavLink
                          to={sub.path}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                              isActive
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 font-bold'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`
                          }
                        >
                          <sub.icon className="w-4 h-4 shrink-0 text-slate-400" />
                          <span className="truncate">{sub.label}</span>
                        </NavLink>
                      </Can>
                    ))}
                  </div>
                )}

                {/* Collapsed Rail Sub-items */}
                {hasSub && isCollapsed && (
                  <div className="flex flex-col items-center gap-1 my-0.5">
                    {item.subItems?.map((sub) => (
                      <Can key={sub.path} do={sub.perm}>
                        <NavLink
                          to={sub.path}
                          className={({ isActive }) =>
                            `p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 transition-colors ${
                              isActive
                                ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`
                          }
                          title={sub.label}
                        >
                          <sub.icon className="w-3.5 h-3.5" />
                        </NavLink>
                      </Can>
                    ))}
                  </div>
                )}
              </div>
            </Can>
          );
        })}
      </div>

      {/* User Info & Logout Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 shrink-0">
        {!isCollapsed ? (
          <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate leading-tight">
                {user?.fullName || 'Staff User'}
              </p>
              <p className="text-[11px] text-slate-400 font-semibold truncate uppercase tracking-wider mt-0.5">
                {user?.roles?.[0] || 'STAFF'}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 transition-colors shrink-0"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center py-1">
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 transition-colors"
              title={`Log Out (${user?.fullName || 'User'})`}
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
