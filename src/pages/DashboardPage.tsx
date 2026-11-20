import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Package,
  ShoppingCart,
  Truck,
  ArrowUpRight,
  ShieldAlert,
  Clock,
  Calendar,
  CheckCircle2,
  AlertOctagon,
  Plus,
  RefreshCw,
  FileText,
  BarChart3,
  Layers,
  Users,
  Wallet,
  CreditCard,
  QrCode,
  ArrowRight,
  TrendingDown,
  Percent,
  Boxes,
  HelpCircle,
  ExternalLink,
  Wifi,
  WifiOff
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { useOfflineSync, OFFLINE_SYNC_EVENT } from '../services/offline/offlineSync.service';
import { formatLKR } from '../utils/currency';
import { formatDate, formatDateTime } from '../utils/date';
import { Badge } from '../components/common/Badge';
import { Link } from 'react-router-dom';

type PeriodType = 'today' | 'week' | 'month' | 'year' | 'all';
type AlertTabType = 'low-stock' | 'expired' | 'near-expiry';
type ActivityTabType = 'sales' | 'purchases' | 'cashflow';

export const DashboardPage: React.FC = () => {
  const [period, setPeriod] = useState<PeriodType>('today');
  const [alertTab, setAlertTab] = useState<AlertTabType>('low-stock');
  const [activityTab, setActivityTab] = useState<ActivityTabType>('sales');
  const [hoveredDay, setHoveredDay] = useState<any | null>(null);

  const { isOnline, pendingCount, isSyncing, syncNow } = useOfflineSync();

  // Fetch unified dashboard overview
  const {
    data: dashboardData,
    isLoading,
    refetch,
    isFetching
  } = useQuery({
    queryKey: ['dashboard-overview', period],
    queryFn: async () => {
      const res = await apiClient.get<any>(`/reports/dashboard-overview?period=${period}`);
      return res;
    },
    refetchInterval: 30000 // auto-refresh every 30 seconds for live POS feed
  });

  // Automatically refresh dashboard when offline sales sync
  useEffect(() => {
    const handleSync = () => {
      refetch();
    };
    window.addEventListener(OFFLINE_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(OFFLINE_SYNC_EVENT, handleSync);
  }, [refetch]);

  const summary = dashboardData?.summary;
  const alerts = dashboardData?.alerts;
  const bestSelling = dashboardData?.bestSelling || [];
  const recentSales = dashboardData?.recentSales || [];
  const recentPurchases = dashboardData?.recentPurchases || [];
  const chartTrends = dashboardData?.charts?.trends || [];

  // Compute max value for chart scaling
  const maxChartVal = Math.max(
    ...chartTrends.map((t: any) => Math.max(t.sales || 0, t.purchases || 0, 1000)),
    1000
  );

  return (
    <div className="space-y-6 pb-12">
      {/* ------------------------------------------------------------- */}
      {/* 1. ADMIN DASHBOARD HEADER & PERIOD SELECTOR                   */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Pharmacy Admin Dashboard
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live retail operations, inventory intelligence, cash flow &amp; compliance alerts
              </p>
            </div>
          </div>
        </div>

        {/* Period Selector & Controls */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Period Filter Buttons */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60 text-xs font-semibold">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'year', label: 'This Year' },
                { id: 'all', label: 'All Time' }
              ] as { id: PeriodType; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                onClick={() => setPeriod(btn.id)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  period === btn.id
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 font-bold shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh dashboard data"
            className="p-2 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin text-emerald-600' : ''}`} />
          </button>

          {/* QR Generator Shortcut */}
          <Link
            to="/admin/qr-generator"
            title="Generate QR codes for counter registration or links"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold shadow-xs transition-all"
          >
            <QrCode className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">QR Generator</span>
          </Link>

          {/* Launch POS Shortcut */}
          <Link
            to="/pos"
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-all"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Launch POS</span>
          </Link>
        </div>
      </div>

      {/* Offline Pending Sync Warning Banner */}
      {pendingCount > 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 rounded-xl">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <span className="font-bold text-sm">
                {pendingCount} offline bill(s) pending synchronization
              </span>
              <p className="text-[11px] opacity-80 mt-0.5">
                Sales were completed offline on this machine. {isOnline ? 'Connection is online — click "Sync Now" to merge into sales analytics.' : 'They will be merged automatically into dashboard revenue and inventory when connection is restored.'}
              </p>
            </div>
          </div>
          {isOnline && (
            <button
              onClick={() => syncNow()}
              disabled={isSyncing}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold flex items-center gap-2 text-xs shadow-xs transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Now to Dashboard'}</span>
            </button>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. QUICK ACTION SHORTCUTS (Item 14)                            */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-slate-50/80 dark:bg-slate-900/60 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Quick Operational Shortcuts</span>
          </span>
          {summary?.cashFlow?.activeSession ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Cash Register Active ({summary.cashFlow.activeSession.cashierName})</span>
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
              No active cash register session
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <Link
            to="/pos"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 group-hover:scale-105 transition-transform">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-emerald-600">
                POS Terminal
              </p>
              <p className="text-[10px] text-slate-400 truncate">New retail bill</p>
            </div>
          </Link>

          <Link
            to="/medicines"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-blue-50 dark:hover:bg-blue-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 group-hover:scale-105 transition-transform">
              <Package className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-blue-600">
                Medicines
              </p>
              <p className="text-[10px] text-slate-400 truncate">Catalog &amp; prices</p>
            </div>
          </Link>

          <Link
            to="/purchases/grn"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-sky-50 dark:hover:bg-sky-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 group-hover:scale-105 transition-transform">
              <Truck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-sky-600">
                New GRN
              </p>
              <p className="text-[10px] text-slate-400 truncate">Supplier intake</p>
            </div>
          </Link>

          <Link
            to="/inventory/expiry-watch"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-rose-600">
                Expiry Watch
              </p>
              <p className="text-[10px] text-slate-400 truncate">
                {(alerts?.expired?.count || 0) + (alerts?.nearExpiry?.count || 0)} alerts
              </p>
            </div>
          </Link>

          <Link
            to="/finance/cash-sessions"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-amber-50 dark:hover:bg-amber-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 group-hover:scale-105 transition-transform">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-amber-600">
                Cash Drawer
              </p>
              <p className="text-[10px] text-slate-400 truncate">Float &amp; reconcile</p>
            </div>
          </Link>

          <Link
            to="/customers"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-purple-50 dark:hover:bg-purple-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 group-hover:scale-105 transition-transform">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-purple-600">
                Customers
              </p>
              <p className="text-[10px] text-slate-400 truncate">Directory &amp; credit</p>
            </div>
          </Link>

          <Link
            to="/reports"
            className="flex items-center gap-2.5 p-2.5 bg-white dark:bg-slate-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 border border-slate-200 dark:border-slate-700/80 rounded-xl transition-all group"
          >
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 group-hover:scale-105 transition-transform">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-indigo-600">
                P&amp;L Reports
              </p>
              <p className="text-[10px] text-slate-400 truncate">Financial audit</p>
            </div>
          </Link>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. PRIMARY FINANCIAL & OPERATIONAL KPI METRICS (Items 2,3,4,5) */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Sales Summary (Period & Today/Week/Month comparisons) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {period === 'today'
                  ? 'Daily Sales'
                  : period === 'week'
                  ? 'Weekly Sales'
                  : period === 'month'
                  ? 'Monthly Sales'
                  : `${period.toUpperCase()} Sales`}
              </p>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1.5">
              {formatLKR(summary?.periodSales?.revenue || 0)}
            </h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {summary?.periodSales?.txCount || 0} bills • Avg {formatLKR(summary?.periodSales?.avgTicket || 0)}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500">
              Today: <strong className="text-slate-800 dark:text-slate-200">{formatLKR(summary?.todaySales?.revenue || 0)}</strong>
            </span>
            <span className="text-slate-500">
              This Month: <strong className="text-slate-800 dark:text-slate-200">{formatLKR(summary?.monthlySales?.revenue || 0)}</strong>
            </span>
          </div>
        </div>

        {/* Card 2: Total Purchases / Procurement (Item 3) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Purchases (GRN)
              </p>
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1.5">
              {formatLKR(summary?.purchases?.totalSpend || 0)}
            </h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {summary?.purchases?.totalCount || 0} shipments received in period
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              Paid: {formatLKR(summary?.purchases?.paidAmount || 0)}
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-medium">
              Due: {formatLKR(summary?.purchases?.pendingAmount || 0)}
            </span>
          </div>
        </div>

        {/* Card 3: Total Profit Summary (Item 4) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Gross &amp; Net Profit
              </p>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {formatLKR(summary?.profit?.grossProfit || 0)}
              </h3>
              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                {summary?.profit?.grossMarginPercent || 0}%
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              COGS: {formatLKR(summary?.profit?.cogs || 0)}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500">Expenses: {formatLKR(summary?.profit?.operatingExpenses || 0)}</span>
            <span className="font-bold text-slate-900 dark:text-white">
              Net: {formatLKR(summary?.profit?.netProfit || 0)}
            </span>
          </div>
        </div>

        {/* Card 4: Current Stock Summary (Item 5) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Current Stock Worth
              </p>
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
                <Boxes className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1.5">
              {formatLKR(summary?.stock?.valuationAtRetail || 0)}
            </h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              Cost: {formatLKR(summary?.stock?.valuationAtCost || 0)} • {summary?.stock?.totalMedicines || 0} SKUs
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-rose-600 dark:text-rose-400 font-medium">
              Out of stock: {summary?.stock?.outOfStockCount || 0}
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-medium">
              Low stock: {summary?.stock?.lowStockCount || 0}
            </span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. CHARTS & BEST SELLING MEDICINES (Items 9 & 13)             */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales & Purchase Trends Chart (Item 13) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" />
                <span>Sales &amp; Procurement Trends</span>
              </h3>
              <p className="text-xs text-slate-400">7-Day comparative operational turnover and inventory intake</p>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
                <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
                <span>Sales</span>
              </span>
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
                <span className="w-3 h-3 rounded bg-sky-500 inline-block" />
                <span>Purchases</span>
              </span>
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
                <span className="w-3 h-3 rounded bg-indigo-500 inline-block" />
                <span>Profit</span>
              </span>
            </div>
          </div>

          {/* Interactive Chart Canvas */}
          <div className="py-6">
            <div className="h-56 w-full flex items-end gap-3 sm:gap-6 pt-6 pb-2 px-2 border-b border-slate-200 dark:border-slate-800 relative">
              {chartTrends.map((d: any, idx: number) => {
                const salesHeight = Math.max(8, Math.min(100, (d.sales / maxChartVal) * 100));
                const purchasesHeight = Math.max(8, Math.min(100, (d.purchases / maxChartVal) * 100));
                const profitHeight = Math.max(4, Math.min(100, (Math.max(0, d.profit) / maxChartVal) * 100));

                return (
                  <div
                    key={d.date || idx}
                    onMouseEnter={() => setHoveredDay(d)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="flex-1 flex flex-col items-center justify-end h-full group relative cursor-pointer"
                  >
                    {/* Hover Tooltip */}
                    {hoveredDay?.date === d.date && (
                      <div className="absolute -top-16 z-30 bg-slate-900 text-white text-[11px] p-2 rounded-xl shadow-xl pointer-events-none whitespace-nowrap border border-slate-700">
                        <p className="font-bold border-b border-slate-700 pb-0.5 mb-1">{d.label}</p>
                        <p className="text-emerald-400">Sales: {formatLKR(d.sales)}</p>
                        <p className="text-sky-400">Purchases: {formatLKR(d.purchases)}</p>
                        <p className="text-indigo-300">Profit: {formatLKR(d.profit)}</p>
                      </div>
                    )}

                    {/* Bars Group */}
                    <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-full">
                      {/* Sales Bar */}
                      <div
                        style={{ height: `${salesHeight}%` }}
                        className="w-1/3 max-w-[18px] bg-emerald-500 hover:bg-emerald-600 rounded-t-md transition-all shadow-xs"
                      />
                      {/* Purchases Bar */}
                      <div
                        style={{ height: `${purchasesHeight}%` }}
                        className="w-1/3 max-w-[18px] bg-sky-500 hover:bg-sky-600 rounded-t-md transition-all shadow-xs"
                      />
                      {/* Profit Bar */}
                      <div
                        style={{ height: `${profitHeight}%` }}
                        className="w-1/3 max-w-[18px] bg-indigo-500 hover:bg-indigo-600 rounded-t-md transition-all shadow-xs"
                      />
                    </div>

                    {/* X-axis Label */}
                    <span className="text-[10px] text-slate-400 font-mono mt-2 truncate w-full text-center">
                      {d.label.split(',')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
            <span>Hover on bars to inspect daily breakdown</span>
            <Link to="/reports" className="text-emerald-600 hover:underline font-semibold flex items-center gap-1">
              <span>View Full Analytics</span> &rarr;
            </Link>
          </div>
        </div>

        {/* Best Selling Medicines (Item 9) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Best Selling Medicines</span>
                </h3>
                <p className="text-xs text-slate-400">Top volume &amp; revenue drivers</p>
              </div>
              <Badge variant="success">Top {bestSelling.length}</Badge>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 mt-2">
              {bestSelling.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <Package className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                  <p>No sales recorded in this period yet.</p>
                </div>
              ) : (
                bestSelling.map((med: any, index: number) => {
                  const maxRevenue = bestSelling[0]?.totalRevenue || 1;
                  const percentWidth = Math.max(10, Math.min(100, (med.totalRevenue / maxRevenue) * 100));

                  return (
                    <div key={med.id} className="py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5 ${
                              index === 0
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300'
                                : index === 1
                                ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                : index === 2
                                ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/80 dark:text-orange-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800/50'
                            }`}
                          >
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {med.brandName || med.name}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">{med.name}</p>
                          </div>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="text-xs font-black text-slate-900 dark:text-white block font-mono">
                            {formatLKR(med.totalRevenue)}
                          </span>
                          <span className="text-[10px] text-emerald-600 font-semibold font-mono">
                            {med.unitsSold} units
                          </span>
                        </div>
                      </div>

                      {/* Mini progress bar */}
                      <div className="w-full bg-slate-100 dark:bg-slate-800 h-1 rounded-full mt-2 overflow-hidden">
                        <div
                          style={{ width: `${percentWidth}%` }}
                          className="h-full bg-emerald-500 rounded-full"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <Link
            to="/medicines"
            className="text-xs text-center text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 font-semibold block pt-3 border-t border-slate-100 dark:border-slate-800"
          >
            Manage Medicine Catalog &rarr;
          </Link>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. INVENTORY SAFETY ALERT CENTER (Items 6, 7, 8)              */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {/* Alerts Header & Tabs */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Pharmaceutical Safety &amp; Stock Alerts</span>
            </h3>
            <p className="text-xs text-slate-400">Real-time alerts for low inventory, expired batches, and near-expiry FEFO lots</p>
          </div>

          {/* Sub-Tabs for Alerts */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => setAlertTab('low-stock')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                alertTab === 'low-stock'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Low Stock</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
                {alerts?.lowStock?.count || 0}
              </span>
            </button>

            <button
              onClick={() => setAlertTab('expired')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                alertTab === 'expired'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Expired</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
                {alerts?.expired?.count || 0}
              </span>
            </button>

            <button
              onClick={() => setAlertTab('near-expiry')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                alertTab === 'near-expiry'
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Near Expiry</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
                {alerts?.nearExpiry?.count || 0}
              </span>
            </button>
          </div>
        </div>

        {/* Tab 1: Low Stock Alerts (Item 6) */}
        {alertTab === 'low-stock' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">Code / SKU</th>
                  <th className="px-6 py-3">Medicine &amp; Brand</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3 text-right">Current Stock</th>
                  <th className="px-6 py-3 text-right">Reorder Threshold</th>
                  <th className="px-6 py-3 text-right">Shortfall</th>
                  <th className="px-6 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {alerts?.lowStock?.items?.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1" />
                      <p>All medicine stock levels are above reorder thresholds.</p>
                    </td>
                  </tr>
                ) : (
                  alerts?.lowStock?.items?.map((item: any) => (
                    <tr key={item.id} className="hover:bg-amber-50/30 dark:hover:bg-amber-950/20 transition-colors">
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-600 dark:text-slate-400">
                        {item.skuCode}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="font-bold text-slate-900 dark:text-white block">{item.brandName || item.name}</span>
                        <span className="text-[10px] text-slate-400">{item.name}</span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">{item.category}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        {item.currentStock}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-slate-600 dark:text-slate-400">
                        {item.reorderLevel}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-amber-600">
                        +{item.shortfall} units
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <Link
                          to="/purchases/grn"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg transition-all"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Order GRN</span>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Expired Medicine Alerts (Item 7) */}
        {alertTab === 'expired' && (
          <div>
            {alerts?.expired?.totalLostValue > 0 && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/60 px-6 flex items-center justify-between text-xs text-rose-800 dark:text-rose-300">
                <span className="flex items-center gap-2 font-semibold">
                  <AlertOctagon className="w-4 h-4 text-rose-600" />
                  <span>Immediate Action Required: Expired lots must be quarantined immediately per NMRA compliance regulations.</span>
                </span>
                <span className="font-bold font-mono">
                  Total Lost Inventory Value: {formatLKR(alerts.expired.totalLostValue)}
                </span>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3">Batch Number</th>
                    <th className="px-6 py-3">Medicine &amp; Brand</th>
                    <th className="px-6 py-3">Expired Date</th>
                    <th className="px-6 py-3 text-right">Expired Quantity</th>
                    <th className="px-6 py-3 text-right">Cost Loss</th>
                    <th className="px-6 py-3 text-center">Status</th>
                    <th className="px-6 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {alerts?.expired?.items?.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                        <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1" />
                        <p>No expired medicine batches found in stock.</p>
                      </td>
                    </tr>
                  ) : (
                    alerts?.expired?.items?.map((item: any) => (
                      <tr key={item.id} className="hover:bg-rose-50/30 dark:hover:bg-rose-950/20 transition-colors">
                        <td className="px-6 py-3.5 font-mono font-bold text-rose-600">
                          {item.batchNumber}
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="font-bold text-slate-900 dark:text-white block">{item.brandName || item.medicineName}</span>
                          <span className="text-[10px] text-slate-400">{item.medicineName}</span>
                        </td>
                        <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400 font-mono">
                          {formatDate(item.expiryDate)} ({item.daysAgo}d ago)
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-rose-600">
                          {item.quantityOnHand} units
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatLKR(item.totalLostValue)}
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <Badge variant="danger">EXPIRED</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <Link
                            to="/inventory/expiry-watch"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 rounded-lg"
                          >
                            <span>Quarantine</span>
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Near Expiry Alerts (Item 8) */}
        {alertTab === 'near-expiry' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">Batch Number</th>
                  <th className="px-6 py-3">Medicine &amp; Brand</th>
                  <th className="px-6 py-3">Expiry Date</th>
                  <th className="px-6 py-3 text-center">Days Remaining</th>
                  <th className="px-6 py-3 text-right">Quantity on Hand</th>
                  <th className="px-6 py-3 text-right">Retail Worth</th>
                  <th className="px-6 py-3 text-center">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {alerts?.nearExpiry?.items?.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1" />
                      <p>No batches are expiring within 90 days.</p>
                    </td>
                  </tr>
                ) : (
                  alerts?.nearExpiry?.items?.map((item: any) => (
                    <tr key={item.id} className="hover:bg-orange-50/30 dark:hover:bg-orange-950/20 transition-colors">
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {item.batchNumber}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="font-bold text-slate-900 dark:text-white block">{item.brandName || item.medicineName}</span>
                        <span className="text-[10px] text-slate-400">{item.medicineName}</span>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-slate-600 dark:text-slate-400">
                        {formatDate(item.expiryDate)}
                      </td>
                      <td className="px-6 py-3.5 text-center font-bold">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] ${
                            item.severity === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {item.daysRemaining} days left
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        {item.quantityOnHand} units
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-slate-600 dark:text-slate-400">
                        {formatLKR(item.quantityOnHand * (item.sellingPrice || 0))}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <Badge variant={item.severity === 'CRITICAL' ? 'danger' : 'warning'}>
                          {item.severity}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 6. RECENT SALES & RECENT PURCHASES & CASH FLOW (Items 10,11,12)*/}
      {/* ------------------------------------------------------------- */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {/* Navigation Tabs */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span>Live Operational Log</span>
            </h3>
            <p className="text-xs text-slate-400">Transaction feeds for counter retail billing, supplier intakes, and cash flows</p>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => setActivityTab('sales')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activityTab === 'sales'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Recent Sales ({recentSales.length})
            </button>
            <button
              onClick={() => setActivityTab('purchases')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activityTab === 'purchases'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Recent Purchases ({recentPurchases.length})
            </button>
            <button
              onClick={() => setActivityTab('cashflow')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activityTab === 'cashflow'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Cash Flow Summary
            </button>
          </div>
        </div>

        {/* Tab 1: Recent Sales (Item 10) */}
        {activityTab === 'sales' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">Invoice Number</th>
                  <th className="px-6 py-3">Date / Time</th>
                  <th className="px-6 py-3">Cashier</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3 text-center">Payment</th>
                  <th className="px-6 py-3 text-right">Items</th>
                  <th className="px-6 py-3 text-right">Grand Total</th>
                  <th className="px-6 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentSales.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                      No sales recorded in this period.
                    </td>
                  </tr>
                ) : (
                  recentSales.map((tx: any) => (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-3.5 font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {tx.invoiceNumber}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">{formatDateTime(tx.createdAt)}</td>
                      <td className="px-6 py-3.5 font-medium">{tx.cashierName}</td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">{tx.customerName}</td>
                      <td className="px-6 py-3.5 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {tx.paymentMethod}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono">{tx.itemsCount}</td>
                      <td className="px-6 py-3.5 text-right font-bold text-slate-900 dark:text-white font-mono">
                        {formatLKR(tx.grandTotal)}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <Badge variant={tx.status === 'COMPLETED' ? 'success' : 'danger'}>
                          {tx.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <div className="p-3 border-t border-slate-100 dark:border-slate-800 text-right px-6">
              <Link to="/sales/invoices" className="text-xs font-bold text-emerald-600 hover:underline">
                View All Invoices &rarr;
              </Link>
            </div>
          </div>
        )}

        {/* Tab 2: Recent Purchases (Item 11) */}
        {activityTab === 'purchases' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">GRN Number</th>
                  <th className="px-6 py-3">Supplier Name</th>
                  <th className="px-6 py-3">Supplier Invoice #</th>
                  <th className="px-6 py-3">Received Date</th>
                  <th className="px-6 py-3 text-right">Items</th>
                  <th className="px-6 py-3 text-right">Total Amount</th>
                  <th className="px-6 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentPurchases.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                      No purchases / GRN records found in this period.
                    </td>
                  </tr>
                ) : (
                  recentPurchases.map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-3.5 font-bold font-mono text-sky-600 dark:text-sky-400">
                        {p.purchaseNumber}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {p.supplierName}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-slate-500">{p.supplierInvoiceNo}</td>
                      <td className="px-6 py-3.5 text-slate-500">{formatDate(p.receivedAt)}</td>
                      <td className="px-6 py-3.5 text-right font-mono">{p.itemCount}</td>
                      <td className="px-6 py-3.5 text-right font-bold text-slate-900 dark:text-white font-mono">
                        {formatLKR(p.totalAmount)}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <Badge variant={p.status === 'RECEIVED' ? 'success' : 'warning'}>
                          {p.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <div className="p-3 border-t border-slate-100 dark:border-slate-800 text-right px-6">
              <Link to="/purchases/grn" className="text-xs font-bold text-sky-600 hover:underline">
                View All Goods Received Notes (GRN) &rarr;
              </Link>
            </div>
          </div>
        )}

        {/* Tab 3: Cash Flow Summary (Item 12) */}
        {activityTab === 'cashflow' && (
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="p-4 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-xl">
                <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">Cash Payments</span>
                  <Wallet className="w-4 h-4" />
                </div>
                <h4 className="text-xl font-black text-slate-900 dark:text-white">
                  {formatLKR(summary?.cashFlow?.cash || 0)}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">Physical tender in register</p>
              </div>

              <div className="p-4 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/60 rounded-xl">
                <div className="flex items-center justify-between text-blue-800 dark:text-blue-300 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">Cards (Credit/Debit)</span>
                  <CreditCard className="w-4 h-4" />
                </div>
                <h4 className="text-xl font-black text-slate-900 dark:text-white">
                  {formatLKR(summary?.cashFlow?.card || 0)}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">Direct merchant settlement</p>
              </div>

              <div className="p-4 bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/60 rounded-xl">
                <div className="flex items-center justify-between text-purple-800 dark:text-purple-300 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">LankaPay QR</span>
                  <QrCode className="w-4 h-4" />
                </div>
                <h4 className="text-xl font-black text-slate-900 dark:text-white">
                  {formatLKR(summary?.cashFlow?.qr || 0)}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">Digital QR payments</p>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">Total Inflow</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <h4 className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatLKR(summary?.cashFlow?.totalInflow || 0)}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">All processed payment methods</p>
              </div>
            </div>

            {/* Cash Session Status Box */}
            <div className="p-4 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {summary?.cashFlow?.activeSession ? (
                      <span>Active Cash Session: {summary.cashFlow.activeSession.cashierName}</span>
                    ) : (
                      <span>No Cash Register Session Currently Open</span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {summary?.cashFlow?.activeSession
                      ? `Opened at ${formatDateTime(summary.cashFlow.activeSession.openedAt)} • Opening Float: ${formatLKR(summary.cashFlow.activeSession.openingFloat)}`
                      : 'Open a drawer session before starting counter sales to maintain cash audit logs.'}
                  </p>
                </div>
              </div>

              <Link
                to="/finance/cash-sessions"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-bold rounded-xl transition-all self-start sm:self-auto"
              >
                <span>Manage Drawer Sessions</span> &rarr;
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
