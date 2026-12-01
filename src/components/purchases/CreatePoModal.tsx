import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { Plus, Trash2, FileCheck, Store, Check, Loader2, AlertCircle } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { formatLKR } from '../../utils/currency';
import { ENV } from '../../config/env';
import { AddMedicineModal } from '../medicines/AddMedicineModal';

interface CreatePoModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: any[];
  medicines: any[];
  onSuccess: () => void;
  onMedicineCreated?: (newMedicine: any) => void;
  draftToResume?: any;
  onDraftSaved?: (draft: any) => void;
}

interface PoItemRow {
  id: string;
  medicineId: string;
  orderedQuantity: string;
  estimatedUnitCost: string;
  notes: string;
}

export const getMedicineCostPrice = (med: any): number => {
  if (!med) return 0;
  const cost = med.costPrice ?? med.purchasePrice ?? med.effectivePurchasePrice;
  if (cost !== null && cost !== undefined && !isNaN(Number(cost)) && Number(cost) > 0) {
    return Number(cost);
  }
  if (Array.isArray(med.batches) && med.batches.length > 0) {
    const withCost = med.batches.filter((b: any) => Number(b.costPrice) > 0);
    if (withCost.length > 0) {
      return Number(withCost[withCost.length - 1].costPrice);
    }
  }
  return 0;
};

export const CreatePoModal: React.FC<CreatePoModalProps> = ({
  isOpen,
  onClose,
  suppliers,
  medicines,
  onSuccess,
  onMedicineCreated,
  draftToResume,
  onDraftSaved
}) => {
  const navigate = useNavigate();

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'unsaved' | 'saving' | 'saved'>('idle');
  const [supplierId, setSupplierId] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNavigatingToPos, setIsNavigatingToPos] = useState(false);
  const [isAddMedicineOpen, setIsAddMedicineOpen] = useState(false);
  const [showCloseWarning, setShowCloseWarning] = useState(false);

  // Local medicines state to support instant additions without waiting for page refetch
  const [localMedicines, setLocalMedicines] = useState<any[]>(medicines || []);

  const [items, setItems] = useState<PoItemRow[]>([
    {
      id: '1',
      medicineId: '',
      orderedQuantity: '100',
      estimatedUnitCost: '',
      notes: ''
    }
  ]);

  const lastSyncedSnapshotRef = useRef<string>('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync localMedicines if parent medicines list updates
  useEffect(() => {
    if (medicines && medicines.length > 0) {
      setLocalMedicines((prev) => {
        const map = new Map<string, any>();
        medicines.forEach((m) => map.set(m.id?.toString(), m));
        prev.forEach((m) => {
          if (!map.has(m.id?.toString())) map.set(m.id?.toString(), m);
        });
        return Array.from(map.values());
      });
    }
  }, [medicines]);

  // Load draft or reset form when modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (draftToResume) {
      setActiveDraftId(draftToResume.id ? draftToResume.id.toString() : null);

      const hasExplicit = draftToResume.meta?.hasExplicitSupplier !== false;
      const initSupplierId = hasExplicit && draftToResume.supplierId ? draftToResume.supplierId.toString() : '';
      const expDate = draftToResume.meta?.expectedDeliveryDate || draftToResume.expectedDeliveryDate;
      const initExpDate = expDate ? expDate.substring(0, 10) : '';
      const initNotes = draftToResume.meta?.notes || draftToResume.notes || '';
      const initItems: PoItemRow[] =
        Array.isArray(draftToResume.items) && draftToResume.items.length > 0
          ? draftToResume.items.map((it: any, idx: number) => {
              const medId = it.medicineId ? it.medicineId.toString() : '';
              const metaNotes = draftToResume.meta?.itemsMeta?.find(
                (m: any) => String(m.medicineId) === medId
              )?.notes;
              const fallbackNote = it.batchNumber && it.batchNumber !== 'PENDING' ? it.batchNumber : '';

              return {
                id: it.id ? it.id.toString() : `item-${idx}-${Date.now()}`,
                medicineId: medId,
                orderedQuantity: String(it.orderedQuantity ?? '100'),
                estimatedUnitCost: String(it.unitCost ?? ''),
                notes: metaNotes || fallbackNote || ''
              };
            })
          : [
              {
                id: '1',
                medicineId: '',
                orderedQuantity: '100',
                estimatedUnitCost: '',
                notes: ''
              }
            ];

      setSupplierId(initSupplierId);
      setExpectedDeliveryDate(initExpDate);
      setNotes(initNotes);
      setItems(initItems);
      setSaveStatus('saved');
      lastSyncedSnapshotRef.current = JSON.stringify({
        supplierId: initSupplierId,
        expectedDeliveryDate: initExpDate,
        notes: initNotes,
        items: initItems
      });
    } else {
      // Fresh new PO
      const defaultItems: PoItemRow[] = [
        {
          id: '1',
          medicineId: '',
          orderedQuantity: '100',
          estimatedUnitCost: '',
          notes: ''
        }
      ];
      setActiveDraftId(null);
      setSupplierId('');
      setExpectedDeliveryDate('');
      setNotes('');
      setItems(defaultItems);
      setSaveStatus('idle');
      lastSyncedSnapshotRef.current = JSON.stringify({
        supplierId: '',
        expectedDeliveryDate: '',
        notes: '',
        items: defaultItems
      });
    }
  }, [isOpen, draftToResume]);

  // Execute Auto-Save to Backend Database
  const performSaveDraft = async () => {
    const hasData = Boolean(
      supplierId ||
      expectedDeliveryDate ||
      notes.trim() ||
      items.some((i) => Boolean(i.medicineId))
    );

    if (!hasData) return;

    setSaveStatus('saving');
    try {
      const validItems = items
        .filter((i) => Boolean(i.medicineId))
        .map((i) => {
          const q = parseFloat(i.orderedQuantity);
          const safeQty = isNaN(q) || q <= 0 ? 1 : q;
          const cost = Math.max(0, parseFloat(i.estimatedUnitCost) || 0);
          return {
            medicineId: String(i.medicineId),
            orderedQuantity: safeQty,
            quantity: safeQty,
            estimatedUnitCost: cost,
            unitCost: cost,
            notes: i.notes?.trim() || undefined
          };
        });

      const res: any = await apiClient.post('/purchases/orders/draft', {
        id: activeDraftId || undefined,
        supplierId: supplierId || undefined,
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        notes: notes?.trim() || undefined,
        items: validItems
      });

      if (res?.id) {
        setActiveDraftId(res.id.toString());
      }
      lastSyncedSnapshotRef.current = JSON.stringify({ supplierId, expectedDeliveryDate, notes, items });
      setSaveStatus('saved');
      if (onDraftSaved) onDraftSaved(res);
    } catch (err) {
      console.error('Auto-save failed:', err);
      setSaveStatus('unsaved');
    }
  };

  // Debounced Auto-Save trigger on form modification
  useEffect(() => {
    if (!isOpen) return;

    const currentSnapshot = JSON.stringify({ supplierId, expectedDeliveryDate, notes, items });
    if (currentSnapshot === lastSyncedSnapshotRef.current) {
      return;
    }

    const hasData = Boolean(
      supplierId ||
      expectedDeliveryDate ||
      notes.trim() ||
      items.some((i) => Boolean(i.medicineId))
    );

    if (!hasData) {
      setSaveStatus('idle');
      return;
    }

    setSaveStatus('unsaved');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      performSaveDraft();
    }, 1400);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [supplierId, expectedDeliveryDate, notes, items, isOpen]);

  // Pause and Navigate to POS Terminal
  const handleSaveAndGoToPos = async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setIsNavigatingToPos(true);
    setSaveStatus('saving');

    try {
      const validItems = items
        .filter((i) => Boolean(i.medicineId))
        .map((i) => {
          const q = parseFloat(i.orderedQuantity);
          const safeQty = isNaN(q) || q <= 0 ? 1 : q;
          const cost = Math.max(0, parseFloat(i.estimatedUnitCost) || 0);
          return {
            medicineId: String(i.medicineId),
            orderedQuantity: safeQty,
            quantity: safeQty,
            estimatedUnitCost: cost,
            unitCost: cost,
            notes: i.notes?.trim() || undefined
          };
        });

      const res: any = await apiClient.post('/purchases/orders/draft', {
        id: activeDraftId || undefined,
        supplierId: supplierId || undefined,
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        notes: notes?.trim() || undefined,
        items: validItems
      });

      if (res?.id) {
        setActiveDraftId(res.id.toString());
      }
      setSaveStatus('saved');
      if (onDraftSaved) onDraftSaved(res);

      toast.success('Purchase Order paused and saved as draft! Opening POS Terminal...');
      onClose();
      navigate('/pos');
    } catch (err: any) {
      toast.error('Failed to save draft before heading to POS: ' + (err.message || 'Error'));
    } finally {
      setIsNavigatingToPos(false);
    }
  };

  const handleAddItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        medicineId: '',
        orderedQuantity: '100',
        estimatedUnitCost: '',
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
          const med = localMedicines.find((m) => m.id?.toString() === value);
          if (med) {
            const cost = getMedicineCostPrice(med);
            updated.estimatedUnitCost = cost > 0 ? cost.toString() : '';
          } else {
            updated.estimatedUnitCost = '';
          }
        }
        return updated;
      })
    );
  };

  const handleMedicineCreated = (newMed?: any) => {
    setIsAddMedicineOpen(false);
    if (!newMed) return;

    setLocalMedicines((prev) => {
      const exists = prev.some((m) => m.id?.toString() === newMed.id?.toString());
      return exists ? prev : [newMed, ...prev];
    });

    const cost = getMedicineCostPrice(newMed);

    setItems((prev) => {
      const blankIdx = prev.findIndex((r) => !r.medicineId);
      if (blankIdx !== -1) {
        const copy = [...prev];
        copy[blankIdx] = {
          ...copy[blankIdx],
          medicineId: newMed.id.toString(),
          estimatedUnitCost: cost > 0 ? cost.toString() : ''
        };
        return copy;
      }
      return [
        ...prev,
        {
          id: Date.now().toString(),
          medicineId: newMed.id.toString(),
          orderedQuantity: '100',
          estimatedUnitCost: cost > 0 ? cost.toString() : '',
          notes: ''
        }
      ];
    });

    toast.success(`Medicine "${newMed.brandName || newMed.name}" added and selected in current Purchase Order!`);
    if (onMedicineCreated) onMedicineCreated(newMed);
  };

  const selectedSupplier = suppliers.find((s) => s.id?.toString() === supplierId);

  const totalOrderedQty = items.reduce(
    (acc, curr) => acc + (parseFloat(curr.orderedQuantity) || 0),
    0
  );

  const totalPoAmount = items.reduce((acc, curr) => {
    const qty = parseFloat(curr.orderedQuantity) || 0;
    const cost = parseFloat(curr.estimatedUnitCost) || 0;
    return acc + (qty * cost);
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      toast.warning('Please select a supplier for this Purchase Order');
      return;
    }

    const validItems = items.filter((i) => {
      const q = parseFloat(i.orderedQuantity);
      return Boolean(i.medicineId) && !isNaN(q) && q > 0;
    });

    if (validItems.length === 0) {
      toast.warning('Please add at least one medicine with a valid quantity to the Purchase Order');
      return;
    }

    setIsSubmitting(true);
    try {
      const itemsPayload = validItems.map((i) => {
        const parsedQty = parseFloat(i.orderedQuantity);
        const safeQty = isNaN(parsedQty) || parsedQty <= 0 ? 1 : parsedQty;
        const cost = Math.max(0, parseFloat(i.estimatedUnitCost) || 0);

        return {
          medicineId: String(i.medicineId),
          orderedQuantity: safeQty,
          quantity: safeQty,
          estimatedUnitCost: cost,
          unitCost: cost,
          notes: i.notes?.trim() || undefined
        };
      });

      await apiClient.post('/purchases/orders', {
        draftId: activeDraftId || undefined,
        supplierId: String(supplierId),
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        notes: notes?.trim() || undefined,
        items: itemsPayload
      });

      toast.success('Purchase Order created successfully!');
      onSuccess();
      onClose();

      // Reset form
      setActiveDraftId(null);
      setSupplierId('');
      setExpectedDeliveryDate('');
      setNotes('');
      setItems([
        {
          id: '1',
          medicineId: '',
          orderedQuantity: '100',
          estimatedUnitCost: '',
          notes: ''
        }
      ]);
      setSaveStatus('idle');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create Purchase Order');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSafeClose = () => {
    if (saveStatus === 'unsaved') {
      setShowCloseWarning(true);
    } else {
      onClose();
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleSafeClose} title="Purchase Order (PO) Builder" maxWidth="3xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Top Auto-Save Indicator Bar */}
          <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeDraftId ? 'Draft Purchase Order' : 'New Purchase Order'}
              </span>
              {activeDraftId && (
                <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-700 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-600">
                  ID: #{activeDraftId}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {saveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 rounded-full border border-amber-200 dark:border-amber-800">
                  <Loader2 className="w-3 h-3 animate-spin text-amber-600" />
                  Saving draft...
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 rounded-full border border-emerald-200 dark:border-emerald-800">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Draft saved to DB
                </span>
              )}
              {saveStatus === 'unsaved' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 rounded-full">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  Unsaved changes
                </span>
              )}
            </div>
          </div>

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
                    {s.name} ({s.phone || 'No phone'})
                  </option>
                ))}
              </select>
              {selectedSupplier && (
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                  <span>Terms: {selectedSupplier.paymentTerms || 'Standard'}</span>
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
                <span>Order Items ({items.length})</span>
              </h4>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddMedicineOpen(true)}
                  className="gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Medicine</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddItemRow}
                  className="gap-1 text-xs"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Add Row</span>
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase tracking-wider sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-2.5">Medicine *</th>
                    <th className="px-3 py-2.5 w-36 text-right">Unit Cost ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-3 py-2.5 w-28 text-right">Ordered Qty *</th>
                    <th className="px-3 py-2.5 w-36 text-right">Line Total ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-3 py-2.5 w-10 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((row) => {
                    const selectedMed = localMedicines.find((m) => m.id?.toString() === row.medicineId);
                    const masterCost = getMedicineCostPrice(selectedMed);
                    const rowQty = parseFloat(row.orderedQuantity) || 0;
                    const rowCost = parseFloat(row.estimatedUnitCost) || 0;
                    const lineTotal = rowQty * rowCost;

                    return (
                      <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-2.5">
                          <select
                            required
                            value={row.medicineId}
                            onChange={(e) => handleItemChange(row.id, 'medicineId', e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500 font-medium"
                          >
                            <option value="">-- Select Medicine --</option>
                            {localMedicines.map((m: any) => {
                              const cost = getMedicineCostPrice(m);
                              return (
                                <option key={m.id} value={m.id}>
                                  {m.brandName || m.name} {m.strength ? `(${m.strength})` : ''} {cost > 0 ? `• Cost: ${formatLKR(cost)}` : '• Cost: N/A'}
                                </option>
                              );
                            })}
                          </select>
                          <div className="mt-1 flex items-center justify-between">
                            <input
                              type="text"
                              placeholder="Optional item note / pack instructions"
                              value={row.notes}
                              onChange={(e) => handleItemChange(row.id, 'notes', e.target.value)}
                              className="w-full px-2 py-0.5 bg-transparent border-0 text-[11px] text-slate-400 placeholder-slate-400 focus:ring-0 focus:border-b focus:border-emerald-500"
                            />
                            {selectedMed && (
                              <span className="shrink-0 text-[10px] text-slate-400 font-medium pl-2">
                                Ref Cost: <strong className={masterCost > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500"}>{masterCost > 0 ? formatLKR(masterCost) : 'None'}</strong>
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={row.estimatedUnitCost}
                            onChange={(e) => handleItemChange(row.id, 'estimatedUnitCost', e.target.value)}
                            className="w-full px-2.5 py-2 text-right font-mono font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                          />
                        </td>

                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="1"
                            required
                            value={row.orderedQuantity}
                            onChange={(e) => handleItemChange(row.id, 'orderedQuantity', e.target.value)}
                            className="w-full px-2.5 py-2 text-right font-mono font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-1 focus:ring-emerald-500"
                          />
                        </td>

                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                          {formatLKR(lineTotal)}
                        </td>

                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(row.id)}
                            disabled={items.length <= 1}
                            className="p-1.5 text-slate-400 hover:text-rose-500 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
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
                PO Terms &amp; Delivery Instructions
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
                  {totalOrderedQty} Units
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs font-bold">
                <span className="text-emerald-700 dark:text-emerald-400">Estimated PO Value (POA):</span>
                <span className="text-sm font-mono text-emerald-700 dark:text-emerald-400">
                  {formatLKR(totalPoAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 hidden sm:block">
              {saveStatus === 'saved' && (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                  <Check className="w-3.5 h-3.5" /> All changes auto-saved as draft
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <Button
                variant="secondary"
                type="button"
                onClick={handleSafeClose}
                disabled={isSubmitting || isNavigatingToPos}
              >
                Cancel
              </Button>

              <Button
                variant="outline"
                type="button"
                onClick={handleSaveAndGoToPos}
                disabled={isSubmitting || isNavigatingToPos}
                className="gap-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold shadow-xs"
              >
                <Store className="w-4 h-4 text-emerald-600" />
                <span>{isNavigatingToPos ? 'Saving...' : 'Save & Go to POS'}</span>
              </Button>

              <Button
                variant="primary"
                type="submit"
                disabled={isSubmitting || isNavigatingToPos}
                className="gap-2"
              >
                <FileCheck className="w-4 h-4" />
                <span>{isSubmitting ? 'Submitting PO...' : 'Generate Purchase Order'}</span>
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Discard / Close Unsaved Warning Dialog */}
      {showCloseWarning && (
        <Modal
          isOpen={showCloseWarning}
          onClose={() => setShowCloseWarning(false)}
          title="Unsaved Changes"
          maxWidth="sm"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 dark:bg-amber-900/40 rounded-xl text-amber-600 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                You have recent changes that haven't finished saving yet. Would you like to save them to your draft now before closing?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowCloseWarning(false);
                  onClose();
                }}
              >
                Discard &amp; Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  setShowCloseWarning(false);
                  await performSaveDraft();
                  toast.success('Draft saved successfully');
                  onClose();
                }}
              >
                Save &amp; Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Embedded Add New Medicine Modal */}
      {isAddMedicineOpen && (
        <AddMedicineModal
          isOpen={isAddMedicineOpen}
          onClose={() => setIsAddMedicineOpen(false)}
          onSuccess={handleMedicineCreated}
          suppliers={suppliers}
        />
      )}
    </>
  );
};
