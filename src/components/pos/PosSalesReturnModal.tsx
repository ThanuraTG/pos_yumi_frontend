import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { formatDateTime } from '../../utils/date';
import { RotateCcw, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';

interface PosSalesReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReturnComplete?: () => void;
}

export const PosSalesReturnModal: React.FC<PosSalesReturnModalProps> = ({
  isOpen,
  onClose,
  onReturnComplete
}) => {
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceSearchResults, setInvoiceSearchResults] = useState<any[]>([]);
  const [foundInvoice, setFoundInvoice] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Return Form State
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [returnQuantity, setReturnQuantity] = useState<string>('1');
  const [returnReason, setReturnReason] = useState<string>('Customer Request / Wrong Medicine');
  const [restockCondition, setRestockCondition] = useState<'RESTOCK' | 'QUARANTINE'>('RESTOCK');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'STORE_CREDIT'>('CASH');
  const [managerPin, setManagerPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getReturnedQtyForItem = (inv: any, item: any): number => {
    if (!item) return 0;
    if (item.returnedQuantity !== undefined) return Number(item.returnedQuantity || 0);
    if (Array.isArray(item.returnItems)) {
      return item.returnItems.reduce((acc: number, r: any) => acc + Number(r.returnQuantity ?? r.quantity ?? 0), 0);
    }
    if (Array.isArray(inv?.salesReturns)) {
      return inv.salesReturns
        .flatMap((sr: any) => sr.returnItems || [])
        .filter((ri: any) => String(ri.saleItemId) === String(item.id))
        .reduce((acc: number, ri: any) => acc + Number(ri.returnQuantity ?? ri.quantity ?? 0), 0);
    }
    return 0;
  };

  const selectInvoice = (inv: any) => {
    setFoundInvoice(inv);
    if (inv.items && inv.items.length > 0) {
      const firstReturnable =
        inv.items.find((it: any) => {
          const ret = getReturnedQtyForItem(inv, it);
          return Number(it.quantity || 1) - ret > 0;
        }) || inv.items[0];
      setSelectedItemId(String(firstReturnable.id));
      const returnedQty = getReturnedQtyForItem(inv, firstReturnable);
      const remaining = Math.max(0, Number(firstReturnable.quantity || 1) - returnedQty);
      setReturnQuantity(String(remaining > 0 ? Math.min(1, remaining) : 0));
    }
  };

  const handleSearchInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceSearchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res: any = await apiClient.get(`/sales/invoices?search=${encodeURIComponent(invoiceSearchQuery.trim())}`);
      const list = res.items || res || [];
      setInvoiceSearchResults(list);
      if (list.length === 1) {
        selectInvoice(list[0]);
      } else if (list.length === 0) {
        setFoundInvoice(null);
        toast.warning('Invoice not found. Please check invoice number (e.g. INV-2026-XXXX).');
      } else {
        setFoundInvoice(null);
      }
    } catch (err: any) {
      toast.error(err.message || 'Invoice search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const selectedItem = foundInvoice?.items?.find((i: any) => String(i.id) === String(selectedItemId));
  const alreadyReturnedQty = getReturnedQtyForItem(foundInvoice, selectedItem);
  const maxReturnQty = Math.max(0, Number(selectedItem?.quantity || 1) - alreadyReturnedQty);
  const netInvoiceRatio =
    foundInvoice && Number(foundInvoice.subtotal) > 0
      ? Number(foundInvoice.grandTotal) / Number(foundInvoice.subtotal)
      : 1;
  const effectiveUnitPaid = selectedItem
    ? (Number(selectedItem.lineTotal ?? Number(selectedItem.quantity) * Number(selectedItem.unitPrice)) /
        Math.max(0.001, Number(selectedItem.quantity || 1))) *
      netInvoiceRatio
    : 0;
  const refundAmount = Number(((parseFloat(returnQuantity) || 0) * effectiveUnitPaid).toFixed(2));
  const isHighRefund = refundAmount > ENV.MANAGER_PIN_REFUND_THRESHOLD;

  const handleProcessReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundInvoice || !selectedItemId) {
      toast.warning('Please select an item to return');
      return;
    }

    const qty = parseFloat(returnQuantity);
    if (isNaN(qty) || qty <= 0 || qty > maxReturnQty) {
      toast.warning(`Invalid return quantity. Maximum returnable: ${maxReturnQty}`);
      return;
    }

    if (isHighRefund) {
      if (!managerPin) {
        toast.warning(`Refund amounts exceeding ${formatLKR(ENV.MANAGER_PIN_REFUND_THRESHOLD)} require Manager Authorization PIN.`);
        return;
      }
      try {
        await apiClient.post('/auth/verify-manager-pin', { pin: managerPin });
      } catch (pinErr: any) {
        const msg = pinErr.response?.data?.message || 'Invalid Manager Authorization PIN.';
        toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await apiClient.post('/sales/returns', {
        saleId: String(foundInvoice.id),
        reason: `${returnReason}${managerPin ? ' (Manager Approved)' : ''}`,
        refundMethod,
        managerPin: isHighRefund ? managerPin : undefined,
        items: [
          {
            saleItemId: String(selectedItemId),
            returnQuantity: qty,
            restockStatus: restockCondition === 'RESTOCK' ? 'RESTOCKED' : 'QUARANTINED'
          }
        ]
      });

      toast.success(
        `Sales Return processed successfully! Refund of ${formatLKR(refundAmount)} issued via ${refundMethod}. ${
          restockCondition === 'RESTOCK' ? 'Stock restored to active batch inventory.' : 'Stock quarantined for safety.'
        }`,
        'Return Processed',
        5500
      );

      setFoundInvoice(null);
      setInvoiceSearchQuery('');
      setSelectedItemId('');
      setReturnQuantity('1');
      setManagerPin('');
      if (onReturnComplete) onReturnComplete();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to process return');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Sales Return & Refund Management" maxWidth="md">
      <div className="space-y-4 text-xs">
        {/* Step 1: Look up invoice */}
        {!foundInvoice ? (
          <div className="space-y-4">
            <form onSubmit={handleSearchInvoice} className="space-y-3">
              <p className="text-slate-500">
                Enter the customer&apos;s invoice / receipt number to locate purchased items for return & refund:
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. INV-2026-4921 or customer phone..."
                  value={invoiceSearchQuery}
                  onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                  className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs font-mono"
                  autoFocus
                  required
                />
                <Button type="submit" disabled={isSearching} className="gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  <span>{isSearching ? 'Searching...' : 'Find Invoice'}</span>
                </Button>
              </div>
            </form>

            {invoiceSearchResults.length > 1 && (
              <div className="space-y-2 pt-2 border-t">
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Multiple matching invoices found ({invoiceSearchResults.length}). Select one:
                </p>
                <div className="max-h-56 overflow-y-auto space-y-2 border rounded-xl p-2 divide-y dark:divide-slate-800">
                  {invoiceSearchResults.map((inv: any) => (
                    <div key={inv.id} className="pt-2 first:pt-0 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold font-mono text-slate-900 dark:text-white">{inv.invoiceNumber}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTime(inv.createdAt)} • {inv.customer?.name || 'Walk-in'} • {formatLKR(inv.grandTotal || inv.totalAmount || inv.finalTotal || 0)}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => selectInvoice(inv)}>
                        Select
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Step 2: Return details form */
          <form onSubmit={handleProcessReturn} className="space-y-3">
            {/* Invoice Info Banner */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900 dark:text-white font-mono">{foundInvoice.invoiceNumber}</p>
                <p className="text-[11px] text-slate-500">
                  {formatDateTime(foundInvoice.createdAt)} • Customer: {foundInvoice.customer?.name || 'Walk-in'}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setFoundInvoice(null);
                  setInvoiceSearchQuery('');
                }}
              >
                Change
              </Button>
            </div>

            {/* Select Item to Return */}
            <div>
              <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                Select Item to Return *
              </label>
              <select
                value={selectedItemId}
                onChange={(e) => {
                  setSelectedItemId(e.target.value);
                  const it = foundInvoice.items.find((x: any) => String(x.id) === e.target.value);
                  if (it) {
                    const rem = Math.max(0, Number(it.quantity || 1) - getReturnedQtyForItem(foundInvoice, it));
                    setReturnQuantity(String(rem));
                  }
                }}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs font-medium"
                required
              >
                {foundInvoice.items?.map((item: any) => (
                  <option key={item.id} value={item.id}>
                    {item.medicine?.brandName || item.medicine?.name} (Batch: {item.batch?.batchNumber}) - {item.quantity} units @ {formatLKR(item.unitPrice)}
                  </option>
                ))}
              </select>
            </div>

            {/* Return Quantity & Condition */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                  Return Quantity (Max: {maxReturnQty}) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={maxReturnQty}
                  value={returnQuantity}
                  onChange={(e) => setReturnQuantity(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                  Medicine Physical Condition *
                </label>
                <select
                  value={restockCondition}
                  onChange={(e: any) => setRestockCondition(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs font-medium"
                >
                  <option value="RESTOCK">Unopened / Good (Restock to Shelf)</option>
                  <option value="QUARANTINE">Damaged / Seal Broken (Quarantine)</option>
                </select>
              </div>
            </div>

            {/* Refund Method & Reason */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                  Refund Tender Mode *
                </label>
                <select
                  value={refundMethod}
                  onChange={(e: any) => setRefundMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs font-bold"
                >
                  <option value="CASH">Cash Refund</option>
                  <option value="STORE_CREDIT">Store Credit / Khata Note</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                  Reason for Return
                </label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs"
                >
                  <option value="Customer Request / Wrong Medicine">Customer Request / Wrong Medicine</option>
                  <option value="Doctor Changed Prescription">Doctor Changed Prescription</option>
                  <option value="Adverse Reaction / Intolerance">Adverse Reaction / Intolerance</option>
                  <option value="Damaged packaging on purchase">Damaged packaging on purchase</option>
                </select>
              </div>
            </div>

            {/* Refund Total Summary */}
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/40 flex justify-between items-center font-mono">
              <span className="font-bold text-emerald-900 dark:text-emerald-200">Total Refund Payable:</span>
              <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                {formatLKR(refundAmount)}
              </span>
            </div>

            {/* Manager PIN for high refunds (> threshold) */}
            {isHighRefund && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1.5">
                <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Refund &gt; {formatLKR(ENV.MANAGER_PIN_REFUND_THRESHOLD)} requires Manager Authorization PIN:
                </p>
                <input
                  type="password"
                  placeholder="Enter Manager Override PIN"
                  value={managerPin}
                  onChange={(e) => setManagerPin(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono"
                  required
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} variant="danger" className="gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Processing...' : 'Complete Sales Return'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};

