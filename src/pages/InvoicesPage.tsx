import { useQuery } from '@tanstack/react-query';
import {
  Ban,
  Calendar,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Can } from '../components/common/Can';
import { Input } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { ThermalReceiptPreview } from '../components/pos/ThermalReceiptPreview';
import { ENV } from '../config/env';
import { apiClient } from '../services/api.client';
import { OFFLINE_SYNC_EVENT, useOfflineSync } from '../services/offline/offlineSync.service';
import { useCashSessionStore } from '../stores/useCashSessionStore';
import { toast } from '../stores/useToastStore';
import { confirmModal } from '../stores/useConfirmStore';
import { formatLKR } from '../utils/currency';
import { formatDate, formatDateTime } from '../utils/date';

export const InvoicesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'today' | 'all' | 'session' | 'custom'>('today');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [previewInvoice, setPreviewInvoice] = useState<any>(null);
  const [viewInvoice, setViewInvoice] = useState<any>(null);
  const [returnInvoice, setReturnInvoice] = useState<any>(null);
  const [selectedReturnItemId, setSelectedReturnItemId] = useState<string>('');
  const [returnQuantity, setReturnQuantity] = useState<string>('1');
  const [returnReason, setReturnReason] = useState<string>('');
  const [restockCondition, setRestockCondition] = useState<'RESTOCK' | 'QUARANTINE'>('RESTOCK');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'STORE_CREDIT'>('CASH');
  const [managerPin, setManagerPin] = useState('');

  const { isOnline, pendingCount, isSyncing, syncNow } = useOfflineSync();
  const { activeSession } = useCashSessionStore();

  const { data: invoicesData, isLoading, refetch } = useQuery({
    queryKey: ['invoices-list', search, filterMode, selectedDate, activeSession?.id],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      params.append('limit', '100');

      if (filterMode === 'today') {
        params.append('date', 'today');
      } else if (filterMode === 'session' && activeSession?.id) {
        params.append('cashSessionId', String(activeSession.id));
      } else if (filterMode === 'custom' && selectedDate) {
        params.append('date', selectedDate);
      }

      return await apiClient.get(`/sales/invoices?${params.toString()}`);
    }
  });

  // Re-fetch invoices automatically whenever an offline sync completes
  useEffect(() => {
    const handleSync = () => {
      refetch();
    };
    window.addEventListener(OFFLINE_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(OFFLINE_SYNC_EVENT, handleSync);
  }, [refetch]);

  const invoices = invoicesData?.items || invoicesData || [];

  // Fallback client-side calculation for summary if not supplied by backend
  const computeClientSummary = (list: any[]) => {
    let totalSales = 0;
    let cashSales = 0;
    let creditSales = 0;
    let bankSales = 0;
    let activeInvoices = 0;

    for (const inv of list) {
      if (inv.status === 'VOIDED') continue;
      activeInvoices++;
      totalSales += Number(inv.grandTotal || 0);

      if (inv.payments && inv.payments.length > 0) {
        let invCashPaid = 0;
        for (const p of inv.payments) {
          const amt = Number(p.amount || 0);
          if (p.paymentMethod === 'CASH') invCashPaid += amt;
          else if (p.paymentMethod === 'CREDIT_CARD' || p.paymentMethod === 'DEBIT_CARD') creditSales += amt;
          else if (p.paymentMethod === 'BANK_TRANSFER' || p.paymentMethod === 'LANKAPAY_QR') bankSales += amt;
        }
        const change = Number(inv.changeAmount || 0);
        cashSales += invCashPaid > Number(inv.grandTotal || 0) ? Math.max(0, invCashPaid - change) : invCashPaid;
      } else if (Number(inv.amountPaid || 0) > 0) {
        cashSales += Number(inv.grandTotal || 0);
      }
    }
    return {
      totalSales,
      cashSales,
      creditSales,
      bankSales,
      totalInvoices: list.length,
      activeInvoices
    };
  };

  const summary = invoicesData?.summary || computeClientSummary(invoices);

  const handlePrintReprint = async (invoice: any) => {
    try {
      await apiClient.post(`/sales/invoices/${invoice.id}/reprint`, {});
      setPreviewInvoice(invoice);
      refetch();
    } catch {
      setPreviewInvoice(invoice);
    }
  };

  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

  const handleProcessReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnInvoice || !selectedReturnItemId || !returnQuantity) {
      toast.warning('Please select an item and enter quantity to return');
      return;
    }

    const item = returnInvoice.items.find((it: any) => String(it.id) === String(selectedReturnItemId));
    if (!item) return;

    const alreadyReturnedQty = Array.isArray(returnInvoice.salesReturns)
      ? returnInvoice.salesReturns
          .flatMap((sr: any) => sr.returnItems || [])
          .filter((ri: any) => String(ri.saleItemId) === String(item.id))
          .reduce((acc: number, ri: any) => acc + Number(ri.returnQuantity ?? 0), 0)
      : Number(item.returnedQuantity || 0);
    const remainingReturnable = Math.max(0, Number(item.quantity) - alreadyReturnedQty);

    const returnQtyNum = parseFloat(returnQuantity);
    if (isNaN(returnQtyNum) || returnQtyNum <= 0) {
      toast.warning('Please enter a valid positive return quantity');
      return;
    }
    if (returnQtyNum > remainingReturnable) {
      toast.warning(`Return quantity (${returnQtyNum}) exceeds remaining returnable quantity (${remainingReturnable})`);
      return;
    }

    const netInvoiceRatio =
      Number(returnInvoice.subtotal) > 0
        ? Number(returnInvoice.grandTotal) / Number(returnInvoice.subtotal)
        : 1;
    const effectiveUnitPaid =
      (Number(item.lineTotal ?? Number(item.quantity) * Number(item.unitPrice)) /
        Math.max(0.001, Number(item.quantity))) *
      netInvoiceRatio;
    const refundAmount = Number((returnQtyNum * effectiveUnitPaid).toFixed(2));
    const requiresPin = refundAmount > ENV.MANAGER_PIN_REFUND_THRESHOLD;

    // Business Rule: Manager PIN required for refunds exceeding threshold
    if (requiresPin) {
      if (!managerPin) {
        toast.warning(`Manager Authorization PIN is required for refunds exceeding ${formatLKR(ENV.MANAGER_PIN_REFUND_THRESHOLD)}`);
        return;
      }
      try {
        await apiClient.post('/auth/verify-manager-pin', { pin: managerPin });
      } catch (pinErr: any) {
        toast.error(pinErr.message || 'Invalid Manager Authorization PIN');
        return;
      }
    }

    setIsSubmittingReturn(true);
    try {
      await apiClient.post('/sales/returns', {
        saleId: String(returnInvoice.id),
        reason: returnReason ? (managerPin ? `${returnReason} (Mgr PIN Verified)` : returnReason) : 'Customer Return',
        refundMethod: refundMethod,
        managerPin: requiresPin ? managerPin : undefined,
        items: [
          {
            saleItemId: String(item.id),
            returnQuantity: returnQtyNum,
            restockStatus: restockCondition === 'RESTOCK' ? 'RESTOCKED' : 'QUARANTINED'
          }
        ]
      });
      toast.success(`Sales return processed successfully. Refund of ${formatLKR(refundAmount)} recorded via ${refundMethod}.`);
      setReturnInvoice(null);
      setSelectedReturnItemId('');
      setReturnQuantity('1');
      setReturnReason('');
      setManagerPin('');
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to process return');
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const handleVoidSale = async (invoice: any) => {
    const confirmed = await confirmModal({
      title: 'Void Sale Invoice',
      message: `Are you sure you want to VOID invoice ${invoice.invoiceNumber}?\nAll dispensed stock will be restored to inventory and this sale will be cancelled.`,
      confirmText: 'Yes, Void Sale',
      cancelText: 'Keep Invoice',
      type: 'danger'
    });
    if (!confirmed) return;

    try {
      await apiClient.post(`/sales/${invoice.id}/void`, { reason: 'User requested cancellation via invoices console' });
      toast.success(`Invoice ${invoice.invoiceNumber} has been successfully VOIDED and inventory restored.`);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to void invoice');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sales Invoices & Thermal Receipts</h2>
          <p className="text-xs text-slate-500">
            Search invoices, reprint customer thermal receipts (58mm/80mm), and process safe returns with stock adjustments
          </p>
        </div>

        {/* Sync Status Button in Invoices Page */}
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <Button
              variant="primary"
              size="sm"
              disabled={!isOnline || isSyncing}
              onClick={() => syncNow()}
              className="flex items-center gap-1.5 font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : `Sync ${pendingCount} Offline Bill(s)`}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Offline Pending Queue Notice */}
      {pendingCount > 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <span className="font-bold">
                {pendingCount} offline sales invoice(s) recorded locally on this terminal.
              </span>
              <p className="text-[11px] opacity-80 mt-0.5">
                These bills were completed without internet. {isOnline ? 'Network connection is detected — click "Sync Now" or the system will sync automatically.' : 'They will automatically upload to the admin dashboard once connection is restored.'}
              </p>
            </div>
          </div>
          {isOnline && (
            <Button
              variant="primary"
              size="sm"
              disabled={isSyncing}
              onClick={() => syncNow()}
              className="font-bold"
            >
              {isSyncing ? 'Syncing Invoices...' : 'Sync All to Database'}
            </Button>
          )}
        </div>
      )}

      {/* Financial Summary Cards: Cash / Credit / Bank breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sales */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              Total Sales ({filterMode === 'today' ? 'Today' : filterMode === 'session' ? 'Shift' : filterMode === 'custom' ? 'Selected Date' : 'All Time'})
            </span>
            <h3 className="text-xl font-bold font-mono text-slate-900 dark:text-white">
              {formatLKR(summary.totalSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              {summary.activeInvoices ?? invoices.length} completed bill(s)
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Cash Category */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
              Cash
            </span>
            <h3 className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
              {formatLKR(summary.cashSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              Physical Cash in Drawer
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        {/* Credit / Card Category */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-800/60 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider block mb-1">
              Credit / Card
            </span>
            <h3 className="text-xl font-bold font-mono text-blue-700 dark:text-blue-400">
              {formatLKR(summary.creditSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              Credit & Debit Cards
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        {/* Bank / QR Category */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-purple-200 dark:border-purple-800/60 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider block mb-1">
              Bank / QR
            </span>
            <h3 className="text-xl font-bold font-mono text-purple-700 dark:text-purple-400">
              {formatLKR(summary.bankSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              Bank Transfer & LankaPay QR
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Landmark className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Daily / Session Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => {
              setFilterMode('today');
              setSelectedDate('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${filterMode === 'today'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Today (Daily View)</span>
          </button>

          {activeSession && (
            <button
              type="button"
              onClick={() => {
                setFilterMode('session');
                setSelectedDate('');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${filterMode === 'session'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Active Shift Register</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setFilterMode('all');
              setSelectedDate('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${filterMode === 'all'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
          >
            <span>All Invoices</span>
          </button>
        </div>

        {/* Search & Custom Date Picker */}
        <div className="flex items-center gap-2 flex-1 md:max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search invoice #, customer name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              if (e.target.value) setFilterMode('custom');
            }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            title="Filter by specific date"
          />
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Invoice #</th>
                <th className="px-6 py-3.5">Date & Time</th>
                <th className="px-6 py-3.5">Customer</th>
                <th className="px-6 py-3.5">Cashier</th>
                <th className="px-6 py-3.5">Payment</th>
                <th className="px-6 py-3.5 text-right">Grand Total ({ENV.DEFAULT_CURRENCY})</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-center">Reprints</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                    No sales invoices found for this selection.
                  </td>
                </tr>
              ) : (
                invoices.map((inv: any) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    onClick={() => setViewInvoice(inv)}
                  >
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="hover:text-emerald-600 transition-colors">{inv.invoiceNumber}</span>
                        {(inv.invoiceNumber?.startsWith('OFFLINE-') || inv.isOfflineSync) && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-sans font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                            Offline Synced
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-500">{formatDateTime(inv.createdAt)}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {inv.customer?.name || 'Walk-in Customer'}
                      </div>
                      {inv.customer?.phone && (
                        <div className="text-slate-400 text-xs font-mono">{inv.customer.phone}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-700 dark:text-slate-300">
                      {inv.cashier?.fullName || 'Cashier'}
                    </td>
                    <td className="px-6 py-4">
                      {inv.payments && inv.payments.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {inv.payments.map((p: any, idx: number) => {
                            const method = p.paymentMethod;
                            const isCash = method === 'CASH';
                            const isCard = method === 'CREDIT_CARD' || method === 'DEBIT_CARD';
                            const isBank = method === 'BANK_TRANSFER' || method === 'LANKAPAY_QR';
                            return (
                              <span
                                key={idx}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isCash
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                    : isCard
                                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                      : isBank
                                        ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                        : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                              >
                                {isCash ? 'CASH' : isCard ? 'CARD' : isBank ? 'BANK/QR' : method}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          CASH
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-bold text-slate-900 dark:text-white text-sm">
                      {formatLKR(inv.grandTotal)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Badge
                        variant={
                          inv.status === 'COMPLETED'
                            ? 'success'
                            : inv.status === 'VOIDED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-center font-mono text-slate-500">
                      {inv.reprintCount > 0 ? (
                        <Badge variant="warning">{inv.reprintCount} printed</Badge>
                      ) : (
                        <span className="text-slate-400">Original</span>
                      )}
                    </td>
                    <td
                      className="px-6 py-4 text-right space-x-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setViewInvoice(inv)}
                        className="gap-1.5"
                        title="View Full Invoice Details"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>View</span>
                      </Button>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handlePrintReprint(inv)}
                        className="gap-1.5"
                        title="Print thermal receipt"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        <span>Receipt</span>
                      </Button>

                      {(inv.status === 'COMPLETED' || inv.status === 'PARTIALLY_REFUNDED') && (
                        <Can do="sales.refund">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              const getReturned = (it: any) =>
                                Array.isArray(inv.salesReturns)
                                  ? inv.salesReturns
                                      .flatMap((sr: any) => sr.returnItems || [])
                                      .filter((ri: any) => String(ri.saleItemId) === String(it.id))
                                      .reduce((acc: number, ri: any) => acc + Number(ri.returnQuantity ?? 0), 0)
                                  : Number(it.returnedQuantity || 0);
                              const firstReturnable =
                                inv.items?.find((it: any) => Number(it.quantity) - getReturned(it) > 0) ||
                                inv.items?.[0];
                              setReturnInvoice(inv);
                              setSelectedReturnItemId(firstReturnable?.id ? String(firstReturnable.id) : '');
                              const rem = firstReturnable
                                ? Math.max(1, Number(firstReturnable.quantity) - getReturned(firstReturnable))
                                : 1;
                              setReturnQuantity(String(Math.min(1, rem)));
                              setReturnReason('');
                              setRestockCondition('RESTOCK');
                              setRefundMethod('CASH');
                              setManagerPin('');
                            }}
                            className="gap-1.5 text-amber-600 border-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Return</span>
                          </Button>
                        </Can>
                      )}

                      {inv.status === 'COMPLETED' && (
                        <Can do="sales.void">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleVoidSale(inv)}
                            className="gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                            title="Void invoice and restock inventory"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Void</span>
                          </Button>
                        </Can>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Full Invoice Details Modal */}
      {viewInvoice && (
        <Modal
          isOpen={!!viewInvoice}
          onClose={() => setViewInvoice(null)}
          title={`Invoice Details: ${viewInvoice.invoiceNumber}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs">
            {/* Invoice Metadata Header */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Invoice Number</span>
                <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  {viewInvoice.invoiceNumber}
                </span>
                <div className="mt-1">
                  <Badge variant={viewInvoice.status === 'COMPLETED' ? 'success' : viewInvoice.status === 'VOIDED' ? 'danger' : 'warning'}>
                    {viewInvoice.status}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Date & Time</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatDateTime(viewInvoice.createdAt)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Cashier</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewInvoice.cashier?.fullName || 'Cashier'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Customer</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewInvoice.customer?.name || 'Walk-in Customer'}
                </span>
                {viewInvoice.customer?.phone && (
                  <span className="text-slate-400 text-[10px] block font-mono">{viewInvoice.customer.phone}</span>
                )}
              </div>
            </div>

            {/* Itemized Dispensed Medicines Table */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Dispensed Medicines & Items ({viewInvoice.items?.length || 0})</span>
              </div>
              <div className="max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-700">
                    <tr>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Batch / Exp</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {viewInvoice.items?.map((it: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {it.medicine?.brandName || it.medicineName || 'Medicine'}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-xs">
                            {it.medicine?.name} {it.medicine?.strength ? `• ${it.medicine.strength}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <div className="text-slate-700 dark:text-slate-300">{it.batch?.batchNumber || 'N/A'}</div>
                          <div className="text-amber-600 dark:text-amber-400 text-[10px]">
                            {it.batch?.expiryDate ? formatDate(it.batch.expiryDate) : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {it.quantity} {it.unit?.unitName || ''}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-600 dark:text-slate-400">
                          {formatLKR(it.unitPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatLKR(it.lineTotal || (it.quantity * it.unitPrice))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial & Payment Breakdown Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Payment Methods */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                <span className="font-bold text-slate-700 dark:text-slate-300 block">Payment Method Breakdown</span>
                <div className="space-y-1.5">
                  {viewInvoice.payments && viewInvoice.payments.length > 0 ? (
                    viewInvoice.payments.map((p: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between font-mono bg-white dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 uppercase">
                          {p.paymentMethod}
                          {p.referenceCode ? ` (${p.referenceCode})` : ''}
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatLKR(p.amount)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-between font-mono bg-white dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">CASH</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatLKR(viewInvoice.grandTotal)}</span>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-slate-500 font-mono">
                  <span>Amount Tendered:</span>
                  <span>{formatLKR(viewInvoice.amountPaid || viewInvoice.grandTotal)}</span>
                </div>
                {(() => {
                  const tenderedAmt = Number(viewInvoice.amountPaid || viewInvoice.grandTotal || 0);
                  const netAmt = Number(viewInvoice.grandTotal || 0);
                  const chg =
                    Number(viewInvoice.changeAmount) > 0
                      ? Number(viewInvoice.changeAmount)
                      : Math.max(0, tenderedAmt - netAmt);
                  return chg > 0 ? (
                    <div className="flex justify-between text-slate-500 font-mono">
                      <span>Change Returned:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {formatLKR(chg)}
                      </span>
                    </div>
                  ) : null;
                })()}
              </div>

              {/* Totals Summary */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                <span className="font-bold text-slate-700 dark:text-slate-300 block">Bill Summary</span>
                <div className="space-y-1 font-mono text-slate-600 dark:text-slate-300">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>{formatLKR(viewInvoice.subtotal)}</span>
                  </div>
                  {Number(viewInvoice.discountAmount || 0) > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Discount:</span>
                      <span>-{formatLKR(viewInvoice.discountAmount)}</span>
                    </div>
                  )}
                  {Number(viewInvoice.taxAmount || 0) > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <span>Tax / SSCL:</span>
                      <span>+{formatLKR(viewInvoice.taxAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between font-bold text-base text-slate-900 dark:text-white">
                    <span>Grand Total:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono">{formatLKR(viewInvoice.grandTotal)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex justify-between items-center pt-3 border-t border-slate-200 dark:border-slate-700">
              <Button
                variant="secondary"
                onClick={() => {
                  handlePrintReprint(viewInvoice);
                }}
                className="gap-1.5"
              >
                <Printer className="w-4 h-4 text-slate-500" />
                <span>Print Receipt (58/80mm)</span>
              </Button>

              <Button variant="secondary" onClick={() => setViewInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Thermal Receipt Preview Modal */}
      {previewInvoice && (
        <ThermalReceiptPreview
          isOpen={!!previewInvoice}
          onClose={() => setPreviewInvoice(null)}
          invoice={previewInvoice}
        />
      )}

      {/* Sales Return Modal */}
      {returnInvoice && (
        <Modal
          isOpen={!!returnInvoice}
          onClose={() => setReturnInvoice(null)}
          title={`Process Return: ${returnInvoice.invoiceNumber}`}
          maxWidth="md"
        >
          <form onSubmit={handleProcessReturn} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-1">
              <p className="text-slate-500">Customer: <span className="font-bold text-slate-900 dark:text-white">{returnInvoice.customer?.name || 'Walk-in'}</span></p>
              <p className="text-slate-500">Invoice Total: <span className="font-bold font-mono text-slate-900 dark:text-white">{formatLKR(returnInvoice.grandTotal)}</span></p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Item to Return *
              </label>
              <select
                required
                value={selectedReturnItemId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedReturnItemId(nextId);
                  const it = returnInvoice.items?.find((x: any) => String(x.id) === String(nextId));
                  if (it) {
                    const returned = Array.isArray(returnInvoice.salesReturns)
                      ? returnInvoice.salesReturns
                          .flatMap((sr: any) => sr.returnItems || [])
                          .filter((ri: any) => String(ri.saleItemId) === String(it.id))
                          .reduce((acc: number, ri: any) => acc + Number(ri.returnQuantity ?? 0), 0)
                      : Number(it.returnedQuantity || 0);
                    const rem = Math.max(0, Number(it.quantity) - returned);
                    setReturnQuantity(String(rem > 0 ? Math.min(1, rem) : 0));
                  }
                }}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              >
                {returnInvoice.items?.map((it: any) => (
                  <option key={it.id} value={it.id}>
                    {it.medicine?.name} ({it.medicine?.brandName}) - Bought {it.quantity} @ {formatLKR(it.unitPrice)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Return Quantity *"
                type="number"
                step="1"
                min="1"
                required
                value={returnQuantity}
                onChange={(e) => setReturnQuantity(e.target.value)}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Item Restock Condition *
                </label>
                <select
                  value={restockCondition}
                  onChange={(e: any) => setRestockCondition(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="RESTOCK">Restock (Seal intact, resalable)</option>
                  <option value="QUARANTINE">Quarantine (Damaged/Exposed/Disposal)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Refund Method *
                </label>
                <select
                  value={refundMethod}
                  onChange={(e: any) => setRefundMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="CASH">Cash Refund (Drawer Disbursal)</option>
                  <option value="STORE_CREDIT">Store Credit Voucher</option>
                </select>
              </div>

              <Input
                label={`Manager PIN (Required for > ${formatLKR(ENV.MANAGER_PIN_REFUND_THRESHOLD)})`}
                type="password"
                placeholder="4-digit PIN"
                value={managerPin}
                onChange={(e) => setManagerPin(e.target.value)}
              />
            </div>

            <Input
              label="Reason for Return *"
              required
              placeholder="e.g. Doctor changed dosage, wrong formulation purchased"
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" type="button" onClick={() => setReturnInvoice(null)}>
                Cancel
              </Button>
              <Button variant="danger" type="submit" disabled={isSubmittingReturn}>
                {isSubmittingReturn ? 'Processing...' : 'Authorize Refund'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

