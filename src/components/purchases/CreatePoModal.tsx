import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { Plus, Trash2, FileCheck, Calendar, Info } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';

interface CreatePoModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: any[];
  medicines: any[];
  onSuccess: () => void;
}

interface PoItemRow {
  id: string;
  medicineId: string;
  orderedQuantity: string;
  unitCost: string;
  notes: string;
}

export const CreatePoModal: React.FC<CreatePoModalProps> = ({
  isOpen,
  onClose,
  suppliers,
  medicines,
  onSuccess
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [items, setItems] = useState<PoItemRow[]>([
    {
      id: '1',
      medicineId: '',
      orderedQuantity: '100',
      unitCost: '',
      notes: ''
    }
  ]);

  const handleAddItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        medicineId: '',
        orderedQuantity: '100',
        unitCost: '',
        notes: ''
      }
    ]);
  };

  const handleRemoveItemRow = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleItemChange = (id: string, field: keyof PoItemRow, value: string) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const updated = { ...i, [field]: value };
        if (field === 'medicineId') {
          const med = medicines.find((m) => m.id?.toString() === value);
          if (med && med.purchasePrice) {
            updated.unitCost = med.purchasePrice.toString();
          }
        }
        return updated;
      })
    );
  };

  const selectedSupplier = suppliers.find((s) => s.id?.toString() === supplierId);

  // Calculations
  const calculatedItems = items.map((item) => {
    const qty = parseFloat(item.orderedQuantity) || 0;
    const cost = parseFloat(item.unitCost) || 0;
    return {
      ...item,
      qty,
      cost,
      lineTotal: qty * cost
    };
  });

  const totalPoAmount = calculatedItems.reduce((acc, curr) => acc + curr.lineTotal, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      toast.warning('Please select a supplier for this Purchase Order');
      return;
    }

    const validItems = items.filter((i) => i.medicineId && parseFloat(i.orderedQuantity) > 0);
    if (validItems.length === 0) {
      toast.warning('Please add at least one medicine with valid quantity to the Purchase Order');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.post('/purchases/orders', {
        supplierId,
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        notes: notes || undefined,
        items: validItems.map((i) => ({
          medicineId: i.medicineId,
          orderedQuantity: parseFloat(i.orderedQuantity) || 0,
          unitCost: parseFloat(i.unitCost) || 0,
          notes: i.notes || undefined
        }))
      });

      toast.success('Purchase Order created successfully!');
      onSuccess();
      onClose();
      // Reset form
      setSupplierId('');
      setExpectedDeliveryDate('');
      setNotes('');
      setItems([
        {
          id: '1',
          medicineId: '',
          orderedQuantity: '100',
          unitCost: '',
          notes: ''
        }
      ]);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create Purchase Order');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Purchase Order (PO)" maxWidth="2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Top Supplier & Order Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Supplier / Distributor *
            </label>
            <select
              required
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
            >
              <option value="">-- Choose Supplier --</option>
              {suppliers.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.phone || 'No phone'}) - Balance: {formatLKR(s.currentBalance || 0)}
                </option>
              ))}
            </select>
            {selectedSupplier && (
              <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                <span>Terms: {selectedSupplier.paymentTerms || 'Standard'}</span>
                <span>•</span>
                <span>Credit Limit: {formatLKR(selectedSupplier.creditLimit || 0)}</span>
              </div>
            )}
          </div>

          <div>
            <Input
              label="Expected Delivery Date"
              type="date"
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
            />
          </div>
        </div>

        {/* Dynamic Items Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-emerald-600" />
              Order Items ({items.length})
            </h4>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddItemRow}
              className="gap-1 text-xs"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Add Medicine</span>
            </Button>
          </div>

          <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase tracking-wider sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2.5 w-[35%]">Medicine *</th>
                  <th className="px-3 py-2.5 w-[20%] text-right">Ordered Qty *</th>
                  <th className="px-3 py-2.5 w-[20%] text-right">Est. Unit Cost ({ENV.DEFAULT_CURRENCY}) *</th>
                  <th className="px-3 py-2.5 w-[20%] text-right">Line Total ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-3 py-2.5 w-[5%] text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((row, index) => {
                  const lineTotal =
                    (parseFloat(row.orderedQuantity) || 0) * (parseFloat(row.unitCost) || 0);

                  return (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-3 py-2">
                        <select
                          required
                          value={row.medicineId}
                          onChange={(e) => handleItemChange(row.id, 'medicineId', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                        >
                          <option value="">-- Select Medicine --</option>
                          {medicines.map((m: any) => (
                            <option key={m.id} value={m.id}>
                              {m.name} {m.brandName ? `(${m.brandName})` : ''} - {m.strength || ''}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Optional item note / pack instructions"
                          value={row.notes}
                          onChange={(e) => handleItemChange(row.id, 'notes', e.target.value)}
                          className="mt-1 w-full px-2 py-0.5 bg-transparent border-0 text-[10px] text-slate-400 placeholder-slate-400 focus:ring-0 focus:border-b focus:border-emerald-500"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="1"
                          required
                          value={row.orderedQuantity}
                          onChange={(e) => handleItemChange(row.id, 'orderedQuantity', e.target.value)}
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

                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        {formatLKR(lineTotal)}
                      </td>

                      <td className="px-3 py-2 text-center">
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

        {/* PO Footer & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              PO Terms & Delivery Instructions
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Please deliver before Friday 10:00 AM. Require temperature-controlled packaging for biotics."
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Total Items:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{items.length} Medicines</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Total Ordered Quantity:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {items.reduce((acc, curr) => acc + (parseFloat(curr.orderedQuantity) || 0), 0)} Units
              </span>
            </div>
            <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between items-center">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Total Estimated PO Value:</span>
              <span className="text-base font-extrabold text-emerald-600 font-mono">
                {formatLKR(totalPoAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting} className="gap-2">
            <FileCheck className="w-4 h-4" />
            <span>{isSubmitting ? 'Submitting PO...' : 'Generate Purchase Order'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
