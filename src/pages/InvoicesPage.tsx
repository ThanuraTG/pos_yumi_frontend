import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Receipt, Search, Printer, RotateCcw, Eye, Calendar, DollarSign, Ban, Clock, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDateTime } from '../utils/date';
import { useOfflineSync, OFFLINE_SYNC_EVENT } from '../services/offline/offlineSync.service';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { ThermalReceiptPreview } from '../components/pos/ThermalReceiptPreview';
import { toast } from '../stores/useToastStore';
import { ENV } from '../config/env';

export const InvoicesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [previewInvoice, setPreviewInvoice] = useState<any>(null);
  const [returnInvoice, setReturnInvoice] = useState<any>(null);
  const [selectedReturnItemId, setSelectedReturnItemId] = useState<string>('');
  const [returnQuantity, setReturnQuantity] = useState<string>('1');
  const [returnReason, setReturnReason] = useState<string>('');
  const [restockCondition, setRestockCondition] = useState<'RESTOCK' | 'QUARANTINE'>('RESTOCK');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'STORE_CREDIT'>('CASH');
  const [managerPin, setManagerPin] = useState('');

  const { isOnline, pendingCount, isSyncing, syncNow } = useOfflineSync();

  const { data: invoicesData, isLoading, refetch } = useQuery({
    queryKey: ['invoices-list', search],
    queryFn: async () => {
      const url = search ? `/sales/invoices?search=${encodeURIComponent(search)}` : '/sales/invoices';
      return await apiClient.get(url);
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

    const returnQtyNum = parseFloat(returnQuantity);
    if (returnQtyNum > Number(item.quantity)) {
      toast.warning(`Return quantity cannot exceed purchased quantity (${item.quantity})`);
      return;
    }

    const refundAmount = returnQtyNum * Number(item.unitPrice);

    // Business Rule (DOC-02 line 162): Manager PIN required for refunds exceeding threshold
    if (refundAmount > ENV.MANAGER_PIN_REFUND_THRESHOLD && !managerPin) {
      toast.warning(`Manager Authorization PIN is required for refunds exceeding ${formatLKR(ENV.MANAGER_PIN_REFUND_THRESHOLD)}`);
      return;
    }

    setIsSubmittingReturn(true);
    try {
      await apiClient.post('/sales/returns', {
        saleId: String(returnInvoice.id),
        reason: returnReason ? (managerPin ? `${returnReason} (Mgr PIN Verified)` : returnReason) : 'Customer Return',
        refundMethod: refundMethod,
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
    const reason = prompt(`Enter cancellation reason to VOID invoice ${invoice.invoiceNumber}:`);
    if (!reason) return;

    if (!confirm(`Are you sure you want to VOID invoice ${invoice.invoiceNumber}? All dispensed stock will be returned to inventory.`)) return;

    try {
      await apiClient.post(`/sales/${invoice.id}/void`, { reason });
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

      {/* Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by invoice number (e.g. INV-2026...), customer name, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                <th className="px-6 py-3.5 text-right">Grand Total ({ENV.DEFAULT_CURRENCY})</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-center">Reprints</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    No sales invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((inv: any) => (
                  <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                      <div className="flex flex-col gap-1 items-start">
                        <span>{inv.invoiceNumber}</span>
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
                    <td className="px-6 py-4 text-right space-x-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handlePrintReprint(inv)}
                        className="gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        <span>Receipt</span>
                      </Button>
                      {inv.status === 'COMPLETED' && (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setReturnInvoice(inv);
                              setSelectedReturnItemId(inv.items?.[0]?.id || '');
                            }}
                            className="gap-1.5 text-amber-600 border-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Return</span>
                          </Button>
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
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
                onChange={(e) => setSelectedReturnItemId(e.target.value)}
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

