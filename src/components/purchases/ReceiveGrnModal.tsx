import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { Plus, Trash2, Truck, AlertTriangle, DollarSign, Calculator } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';

interface ReceiveGrnModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: any[];
  medicines: any[];
  purchaseOrders: any[];
  onSuccess: () => void;
  initialPoId?: string;
}

interface GrnItemRow {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: string;
  bonusQuantity: string;
  unitCost: string;
  sellingPrice: string;
}

export const ReceiveGrnModal: React.FC<ReceiveGrnModalProps> = ({
  isOpen,
  onClose,
  suppliers,
  medicines,
  purchaseOrders,
  onSuccess,
  initialPoId
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [linkedPoId, setLinkedPoId] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');
  const [amountPaid, setAmountPaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'BANK_TRANSFER' | 'CHEQUE' | 'CASH'>('BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialPoId && isOpen) {
      handleSelectPo(initialPoId);
    }
  }, [initialPoId, isOpen]);

  // Dynamic multi-medicine items table
  const [items, setItems] = useState<GrnItemRow[]>([
    {
      id: '1',
      medicineId: '',
      batchNumber: '',
      expiryDate: '',
      quantity: '100',
      bonusQuantity: '0',
      unitCost: '',
      sellingPrice: ''
    }
  ]);

  const handleAddItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        medicineId: '',
        batchNumber: '',
        expiryDate: '',
        quantity: '100',
        bonusQuantity: '0',
        unitCost: '',
        sellingPrice: ''
      }
    ]);
  };

  const handleRemoveItemRow = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleItemChange = (id: string, field: keyof GrnItemRow, value: string) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const updated = { ...i, [field]: value };
        if (field === 'medicineId') {
          const med = medicines.find((m) => m.id?.toString() === value);
          if (med) {
            if (med.purchasePrice) updated.unitCost = med.purchasePrice.toString();
            if (med.sellingPrice) updated.sellingPrice = med.sellingPrice.toString();
          }
        }
        return updated;
      })
    );
  };

  // If user selects a linked PO, auto-fill supplier and items
  const handleSelectPo = (poId: string) => {
    setLinkedPoId(poId);
    if (!poId) return;
    const po = purchaseOrders.find((p) => p.id?.toString() === poId);
    if (po) {
      if (po.supplierId) setSupplierId(po.supplierId.toString());
      if (po.items && po.items.length > 0) {
        setItems(
          po.items.map((pi: any, idx: number) => ({
            id: (Date.now() + idx).toString(),
            medicineId: pi.medicineId?.toString() || '',
            batchNumber: '',
            expiryDate: '',
            quantity: pi.orderedQuantity?.toString() || '100',
            bonusQuantity: '0',
            unitCost: pi.unitCost?.toString() || '',
            sellingPrice: pi.sellingPrice?.toString() || ''
          }))
        );
      }
    }
  };

  // Financial calculations
  const subtotal = items.reduce((sum, item) => {
    const q = parseFloat(item.quantity) || 0;
    const c = parseFloat(item.unitCost) || 0;
    return sum + q * c;
  }, 0);

  const disc = parseFloat(discountAmount) || 0;
  const tax = parseFloat(taxAmount) || 0;
  const grandTotal = Math.max(0, subtotal - disc + tax);
  const paid = parseFloat(amountPaid) || 0;
  const remainingPayable = Math.max(0, grandTotal - paid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !supplierInvoiceNo) {
      toast.warning('Supplier and Supplier Invoice # are mandatory.');
      return;
    }

    // Validate items
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      if (!it.medicineId || !it.batchNumber || !it.expiryDate || !it.unitCost || !it.sellingPrice) {
        toast.warning(`Please complete all fields for Medicine row #${idx + 1}`);
        return;
      }

      const exp = new Date(it.expiryDate);
      if (exp <= new Date()) {
        toast.warning(`Row #${idx + 1} (${it.batchNumber}) has an expired expiry date. Dispensing blocked.`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await apiClient.post('/purchases/grn', {
        supplierId,
        supplierInvoiceNo,
        purchaseOrderId: linkedPoId || undefined,
        discountAmount: disc,
        taxAmount: tax,
        amountPaid: paid,
        paymentMethod: paid > 0 ? paymentMethod : undefined,
        paymentReference: paid > 0 ? paymentReference : undefined,
        items: items.map((it) => {
          const billedQty = parseFloat(it.quantity) || 0;
          const bonusQty = parseFloat(it.bonusQuantity) || 0;
          return {
            medicineId: it.medicineId,
            batchNumber: it.batchNumber.trim().toUpperCase(),
            expiryDate: it.expiryDate,
            quantity: billedQty,
            receivedQuantity: billedQty,
            bonusQuantity: bonusQty,
            unitCost: parseFloat(it.unitCost),
            sellingPrice: parseFloat(it.sellingPrice)
          };
        })
      });

      toast.success('Goods Received Note (GRN) logged successfully! Batches created and inventory updated.');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to receive goods (GRN)');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Purchase Invoice Entry & Goods Received (GRN)"
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Top Info Header */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Select Supplier *
            </label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl font-medium"
              required
            >
              <option value="">-- Choose Supplier --</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.paymentTerms || 'Standard Credit'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Supplier Invoice / Delivery Order (DO) # *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. INV-90421"
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl font-mono"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
              Link Existing Purchase Order (Optional)
            </label>
            <select
              value={linkedPoId}
              onChange={(e) => handleSelectPo(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl font-mono text-[11px]"
            >
              <option value="">-- Direct Delivery (No PO) --</option>
              {purchaseOrders
                .filter((p) => p.status === 'ORDERED' || p.status === 'DRAFT')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.purchaseNumber} ({p.supplier?.name} - {formatLKR(p.totalAmount)})
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Multi-Medicine Items Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
              Delivered Medicines & Batch Information ({items.length} Lines)
            </h4>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleAddItemRow}
              className="gap-1 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Another Medicine</span>
            </Button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs min-w-[750px]">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold uppercase text-[10px] sticky top-0 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-3 py-2">Medicine *</th>
                  <th className="px-3 py-2">Batch # *</th>
                  <th className="px-3 py-2">Expiry *</th>
                  <th className="px-3 py-2 w-20">Billed Qty</th>
                  <th className="px-3 py-2 w-20">Bonus Qty</th>
                  <th className="px-3 py-2 w-24">Unit Cost ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-3 py-2 w-24">Retail ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-3 py-2 text-right">Line Total</th>
                  <th className="px-2 py-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((it, idx) => {
                  const bQty = parseFloat(it.quantity) || 0;
                  const freeQty = parseFloat(it.bonusQuantity) || 0;
                  const cPrice = parseFloat(it.unitCost) || 0;
                  const lineTotal = bQty * cPrice;
                  const effectiveCost = bQty + freeQty > 0 ? lineTotal / (bQty + freeQty) : cPrice;

                  return (
                    <tr key={it.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-2">
                        <select
                          value={it.medicineId}
                          onChange={(e) => handleItemChange(it.id, 'medicineId', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs"
                          required
                        >
                          <option value="">-- Choose Medicine --</option>
                          {medicines.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.brandName || m.name} ({m.strength})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          placeholder="e.g. B-01"
                          value={it.batchNumber}
                          onChange={(e) => handleItemChange(it.id, 'batchNumber', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs font-bold"
                          required
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="date"
                          value={it.expiryDate}
                          onChange={(e) => handleItemChange(it.id, 'expiryDate', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs"
                          required
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={(e) => handleItemChange(it.id, 'quantity', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono font-bold text-center"
                          required
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          value={it.bonusQuantity}
                          onChange={(e) => handleItemChange(it.id, 'bonusQuantity', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono text-center"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={it.unitCost}
                          onChange={(e) => handleItemChange(it.id, 'unitCost', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono text-right"
                          required
                        />
                        {freeQty > 0 && (
                          <span className="text-[10px] text-emerald-600 block mt-0.5">
                            Eff: {formatLKR(effectiveCost)}
                          </span>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={it.sellingPrice}
                          onChange={(e) => handleItemChange(it.id, 'sellingPrice', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono text-right font-bold text-emerald-600"
                          required
                        />
                      </td>
                      <td className="p-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        {formatLKR(lineTotal)}
                      </td>
                      <td className="p-2 text-center">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(it.id)}
                            className="text-slate-400 hover:text-rose-500 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Financial Summary, Discounts & Immediate Tender */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border">
          {/* Left: Discounts and Payment Mode */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Trade Discount ({ENV.DEFAULT_CURRENCY})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Tax / VAT ({ENV.DEFAULT_CURRENCY})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-700 pt-2">
              <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                Immediate Payment / Advance ({ENV.DEFAULT_CURRENCY})
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={grandTotal}
                  placeholder="0.00 (or Full)"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border rounded-lg font-mono font-bold text-xs"
                />
                <button
                  type="button"
                  onClick={() => setAmountPaid(grandTotal.toString())}
                  className="px-2 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold"
                >
                  Pay Full in Cash/Bank
                </button>
              </div>
            </div>

            {paid > 0 && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <select
                  value={paymentMethod}
                  onChange={(e: any) => setPaymentMethod(e.target.value)}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg text-xs"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
                <input
                  type="text"
                  placeholder="Payment / Cheque Ref #"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs"
                />
              </div>
            )}
          </div>

          {/* Right: Totals Breakdown */}
          <div className="flex flex-col justify-between space-y-2 border-l border-slate-200 dark:border-slate-700 pl-4 font-mono">
            <div className="space-y-1">
              <div className="flex justify-between text-slate-500">
                <span>Gross Invoice Subtotal:</span>
                <span>{formatLKR(subtotal)}</span>
              </div>
              {disc > 0 && (
                <div className="flex justify-between text-rose-500 font-bold">
                  <span>Trade Discount:</span>
                  <span>-{formatLKR(disc)}</span>
                </div>
              )}
              {tax > 0 && (
                <div className="flex justify-between text-amber-600">
                  <span>Tax / VAT:</span>
                  <span>+{formatLKR(tax)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>NET TOTAL AMOUNT:</span>
                <span>{formatLKR(grandTotal)}</span>
              </div>
            </div>

            <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Paid Now:</span>
                <span>{formatLKR(paid)}</span>
              </div>
              <div className="flex justify-between text-rose-600 font-extrabold text-sm border-t pt-1">
                <span>Supplier Credit (Payable):</span>
                <span>{formatLKR(remainingPayable)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            <Truck className="w-4 h-4" />
            <span>{isSubmitting ? 'Receiving Goods...' : 'Confirm Goods Received (Post GRN)'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
