import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { RotateCcw, Plus, Trash2, AlertOctagon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';

interface PurchaseReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: any[];
  onSuccess: () => void;
}

interface ReturnItemRow {
  id: string;
  batchId: string;
  quantity: string;
  unitCost: string;
  reason: string;
}

export const PurchaseReturnModal: React.FC<PurchaseReturnModalProps> = ({
  isOpen,
  onClose,
  suppliers,
  onSuccess
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch batches available for return
  const { data: batchesData } = useQuery({
    queryKey: ['batches-for-return'],
    queryFn: async () => await apiClient.get('/batches?limit=150')
  });
  const batches = Array.isArray(batchesData) ? batchesData : (batchesData?.items || []);

  // Filter batches by selected supplier (matching batch, medicine, or purchase link; keep batches without supplier tag selectable)
  const filteredBatches = batches.filter((b: any) => {
    if (!supplierId) return true;
    const directSupplierId = b.supplierId?.toString();
    const medSupplierId = b.medicine?.supplierId?.toString();
    const hasPurchaseMatch = Array.isArray(b.purchaseItems)
      ? b.purchaseItems.some((pi: any) => pi.purchase?.supplierId?.toString() === supplierId)
      : false;
    if (directSupplierId) return directSupplierId === supplierId;
    if (hasPurchaseMatch) return true;
    if (medSupplierId) return medSupplierId === supplierId;
    return true;
  });

  const [items, setItems] = useState<ReturnItemRow[]>([
    {
      id: '1',
      batchId: '',
      quantity: '1',
      unitCost: '',
      reason: 'Damaged / Broken Packaging'
    }
  ]);

  const handleAddItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        batchId: '',
        quantity: '1',
        unitCost: '',
        reason: 'Damaged / Broken Packaging'
      }
    ]);
  };

  const handleRemoveItemRow = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleItemChange = (id: string, field: keyof ReturnItemRow, value: string) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const updated = { ...i, [field]: value };
        if (field === 'batchId') {
          const b = batches.find((item: any) => item.id?.toString() === value);
          if (b) {
            updated.unitCost = (b.costPrice || 0).toString();
          }
        }
        return updated;
      })
    );
  };

  const calculatedItems = items.map((item) => {
    const qty = parseFloat(item.quantity) || 0;
    const cost = parseFloat(item.unitCost) || 0;
    return {
      ...item,
      qty,
      cost,
      lineTotal: qty * cost
    };
  });

  const totalReturnAmount = calculatedItems.reduce((acc, curr) => acc + curr.lineTotal, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      toast.warning('Please select a supplier for the return');
      return;
    }

    const validItems = items.filter((i) => i.batchId && parseFloat(i.quantity) > 0);
    if (validItems.length === 0) {
      toast.warning('Please add at least one batch item to return');
      return;
    }

    // Check quantity bounds against batch stock
    for (const item of validItems) {
      const b = batches.find((batch: any) => batch.id?.toString() === item.batchId);
      const stock = Number(b?.quantityOnHand ?? b?.currentStock ?? 0);
      if (b && parseFloat(item.quantity) > stock) {
        toast.warning(
          `Return quantity (${item.quantity}) for batch "${b.batchNumber}" exceeds available stock (${stock})`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await apiClient.post('/purchases/returns', {
        supplierId,
        notes: notes || undefined,
        items: validItems.map((i) => ({
          batchId: i.batchId,
          quantity: parseFloat(i.quantity) || 0,
          unitCost: parseFloat(i.unitCost) || 0,
          reason: i.reason || undefined
        }))
      });

      toast.success(`Purchase Return processed successfully! Supplier credit note generated.`);
      onSuccess();
      onClose();
      // Reset
      setSupplierId('');
      setNotes('');
      setItems([
        {
          id: '1',
          batchId: '',
          quantity: '1',
          unitCost: '',
          reason: 'Damaged / Broken Packaging'
        }
      ]);
    } catch (err: any) {
      toast.error(err.message || 'Failed to process purchase return');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Purchase Return to Supplier (Debit / Credit Note)" maxWidth="2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Top Supplier Select */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Supplier / Distributor *
          </label>
          <select
            required
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
          >
            <option value="">-- Choose Supplier to Return Goods --</option>
            {suppliers.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name} (Outstanding Payable: {formatLKR(s.currentBalance || 0)})
              </option>
            ))}
          </select>
        </div>

        {/* Dynamic Return Items Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 text-rose-500" />
              Returned Batches ({items.length})
            </h4>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddItemRow}
              className="gap-1 text-xs"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Add Batch</span>
            </Button>
          </div>

          <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase tracking-wider sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2.5 w-[35%]">Batch / Medicine *</th>
                  <th className="px-3 py-2.5 w-[15%] text-right">Return Qty *</th>
                  <th className="px-3 py-2.5 w-[15%] text-right">Unit Cost ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-3 py-2.5 w-[25%]">Reason</th>
                  <th className="px-3 py-2.5 w-[10%] text-right">Credit ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-2 py-2.5 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((row) => {
                  const lineTotal =
                    (parseFloat(row.quantity) || 0) * (parseFloat(row.unitCost) || 0);

                  const selectedBatch = batches.find((b: any) => b.id?.toString() === row.batchId);

                  return (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-3 py-2">
                        <select
                          required
                          value={row.batchId}
                          onChange={(e) => handleItemChange(row.id, 'batchId', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                        >
                          <option value="">-- Choose Stock Batch --</option>
                          {filteredBatches.map((b: any) => (
                            <option key={b.id} value={b.id}>
                              {b.medicine?.name} - Batch: {b.batchNumber} (Stock: {b.quantityOnHand ?? b.currentStock ?? 0})
                            </option>
                          ))}
                        </select>
                        {selectedBatch && (
                          <div className="mt-1 text-[10px] text-slate-400">
                            Available Stock: <span className="font-bold text-slate-600 dark:text-slate-300">{selectedBatch.quantityOnHand ?? selectedBatch.currentStock ?? 0}</span> units
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="1"
                          required
                          value={row.quantity}
                          onChange={(e) => handleItemChange(row.id, 'quantity', e.target.value)}
                          className="w-full px-2 py-1.5 text-right font-mono font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={row.unitCost}
                          onChange={(e) => handleItemChange(row.id, 'unitCost', e.target.value)}
                          placeholder="0.00"
                          className="w-full px-2 py-1.5 text-right font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <select
                          value={row.reason}
                          onChange={(e) => handleItemChange(row.id, 'reason', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                        >
                          <option value="Damaged / Broken Packaging">Damaged / Broken Packaging</option>
                          <option value="Short Expiry / Rejection">Short Expiry / Rejection</option>
                          <option value="Supplier Recall">Supplier Recall</option>
                          <option value="Incorrect Delivery / Excess">Incorrect Delivery / Excess</option>
                          <option value="Quality Concern">Quality Concern</option>
                        </select>
                      </td>

                      <td className="px-3 py-2 text-right font-mono font-bold text-rose-600">
                        {formatLKR(lineTotal)}
                      </td>

                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(row.id)}
                          disabled={items.length <= 1}
                          className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Notes and Credit Note Total */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Return Dispatch Notes & RMA Ref
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Return authorization # RA-8841 received from supplier rep."
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="p-4 bg-rose-50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/50 space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-rose-800 dark:text-rose-300">Batches to Deduct:</span>
              <span className="font-bold text-rose-900 dark:text-rose-200">{items.length} Batches</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-rose-800 dark:text-rose-300">Total Units to Return:</span>
              <span className="font-bold text-rose-900 dark:text-rose-200">
                {items.reduce((acc, curr) => acc + (parseFloat(curr.quantity) || 0), 0)} Units
              </span>
            </div>
            <div className="border-t border-rose-200 dark:border-rose-900/50 pt-2 flex justify-between items-center">
              <span className="text-xs font-bold text-rose-800 dark:text-rose-300">Total Credit Note Value:</span>
              <span className="text-base font-extrabold text-rose-600 font-mono">
                {formatLKR(totalReturnAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" disabled={isSubmitting} className="gap-2">
            <RotateCcw className="w-4 h-4" />
            <span>{isSubmitting ? 'Processing Return...' : 'Confirm Return & Deduct Stock'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
