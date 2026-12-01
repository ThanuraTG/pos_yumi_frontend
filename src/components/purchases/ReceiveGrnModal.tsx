import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { Plus, Trash2, Truck, AlertTriangle, DollarSign, Calculator, Store, Check, Loader2, AlertCircle } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';
import { AddMedicineModal } from '../medicines/AddMedicineModal';

interface ReceiveGrnModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: any[];
  medicines: any[];
  purchaseOrders: any[];
  onSuccess: () => void;
  initialPoId?: string;
  onMedicineCreated?: (newMedicine: any) => void;
  draftToResume?: any;
  onDraftSaved?: (draft: any) => void;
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

export const getMedicineRetailPrice = (med: any): number => {
  if (!med) return 0;
  const sell = med.sellingPrice ?? med.effectiveSellingPrice;
  if (sell !== null && sell !== undefined && !isNaN(Number(sell)) && Number(sell) > 0) {
    return Number(sell);
  }
  if (Array.isArray(med.batches) && med.batches.length > 0) {
    const withSell = med.batches.filter((b: any) => Number(b.sellingPrice) > 0);
    if (withSell.length > 0) {
      return Number(withSell[withSell.length - 1].sellingPrice);
    }
  }
  return 0;
};

export const ReceiveGrnModal: React.FC<ReceiveGrnModalProps> = ({
  isOpen,
  onClose,
  suppliers,
  medicines,
  purchaseOrders,
  onSuccess,
  initialPoId,
  onMedicineCreated,
  draftToResume,
  onDraftSaved
}) => {
  const navigate = useNavigate();

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'unsaved' | 'saving' | 'saved'>('idle');
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [linkedPoId, setLinkedPoId] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');
  const [amountPaid, setAmountPaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'BANK_TRANSFER' | 'CHEQUE' | 'CASH'>('BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNavigatingToPos, setIsNavigatingToPos] = useState(false);
  const [isAddMedicineOpen, setIsAddMedicineOpen] = useState(false);
  const [showCloseWarning, setShowCloseWarning] = useState(false);

  // Local medicines state to support instant additions without waiting for page refetch
  const [localMedicines, setLocalMedicines] = useState<any[]>(medicines || []);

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

  const lastSyncedSnapshotRef = useRef<string>('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Load draft or initialize/reset form when modal opens (applying initialPoId after reset)
  useEffect(() => {
    if (!isOpen) return;

    if (draftToResume) {
      setActiveDraftId(draftToResume.id ? draftToResume.id.toString() : null);

      const hasExplicit = draftToResume.meta?.hasExplicitSupplier !== false;
      const initSupplierId = hasExplicit && draftToResume.supplierId ? draftToResume.supplierId.toString() : '';
      const initInvoiceNo = draftToResume.meta?.supplierInvoiceNo || draftToResume.supplierInvoiceNo || '';
      const initLinkedPoId = draftToResume.meta?.purchaseOrderId ? draftToResume.meta.purchaseOrderId.toString() : '';
      const initDiscount = String(draftToResume.meta?.discountAmount ?? draftToResume.discountAmount ?? '0');
      const initTax = String(draftToResume.meta?.taxAmount ?? draftToResume.taxAmount ?? '0');
      const initPaid = String(draftToResume.meta?.amountPaid ?? draftToResume.amountPaid ?? '0');
      const initMethod = (draftToResume.meta?.paymentMethod || 'BANK_TRANSFER') as 'BANK_TRANSFER' | 'CHEQUE' | 'CASH';
      const initRef = draftToResume.meta?.paymentReference || '';

      let initItems: GrnItemRow[];
      if (draftToResume.meta?.itemsMeta && Array.isArray(draftToResume.meta.itemsMeta) && draftToResume.meta.itemsMeta.length > 0) {
        initItems = draftToResume.meta.itemsMeta.map((it: any, idx: number) => ({
          id: `grn-res-${idx}-${Date.now()}`,
          medicineId: it.medicineId ? it.medicineId.toString() : '',
          batchNumber: it.batchNumber || '',
          expiryDate: it.expiryDate ? it.expiryDate.substring(0, 10) : '',
          quantity: String(it.quantity ?? '100'),
          bonusQuantity: String(it.bonusQuantity ?? '0'),
          unitCost: String(it.unitCost ?? ''),
          sellingPrice: String(it.sellingPrice ?? '')
        }));
      } else if (Array.isArray(draftToResume.items) && draftToResume.items.length > 0) {
        initItems = draftToResume.items.map((it: any, idx: number) => ({
          id: it.id ? it.id.toString() : `grn-res-${idx}-${Date.now()}`,
          medicineId: it.medicineId ? it.medicineId.toString() : '',
          batchNumber: it.batchNumber && it.batchNumber !== 'PENDING' ? it.batchNumber : '',
          expiryDate: it.expiryDate ? it.expiryDate.substring(0, 10) : '',
          quantity: String(it.receivedQuantity ?? it.orderedQuantity ?? '100'),
          bonusQuantity: String(it.bonusQuantity ?? '0'),
          unitCost: String(it.unitCost ?? ''),
          sellingPrice: String(it.sellingPrice ?? '')
        }));
      } else {
        initItems = [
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
        ];
      }

      setSupplierId(initSupplierId);
      setSupplierInvoiceNo(initInvoiceNo);
      setLinkedPoId(initLinkedPoId);
      setDiscountAmount(initDiscount);
      setTaxAmount(initTax);
      setAmountPaid(initPaid);
      setPaymentMethod(initMethod);
      setPaymentReference(initRef);
      setItems(initItems);
      setSaveStatus('saved');
      lastSyncedSnapshotRef.current = JSON.stringify({
        supplierId: initSupplierId,
        supplierInvoiceNo: initInvoiceNo,
        linkedPoId: initLinkedPoId,
        discountAmount: initDiscount,
        taxAmount: initTax,
        amountPaid: initPaid,
        paymentMethod: initMethod,
        paymentReference: initRef,
        items: initItems
      });
    } else {
      const defaultItems: GrnItemRow[] = [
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
      ];
      setActiveDraftId(null);
      setSupplierId('');
      setSupplierInvoiceNo('');
      setLinkedPoId('');
      setDiscountAmount('0');
      setTaxAmount('0');
      setAmountPaid('0');
      setPaymentReference('');
      setItems(defaultItems);
      setSaveStatus('idle');
      lastSyncedSnapshotRef.current = JSON.stringify({
        supplierId: '',
        supplierInvoiceNo: '',
        linkedPoId: '',
        discountAmount: '0',
        taxAmount: '0',
        amountPaid: '0',
        paymentMethod,
        paymentReference: '',
        items: defaultItems
      });

      if (initialPoId) {
        handleSelectPo(initialPoId);
      }
    }
  }, [isOpen, draftToResume, initialPoId]);

  // Execute Auto-Save to Backend Database
  const performSaveDraft = async () => {
    const hasData = Boolean(
      supplierId ||
      supplierInvoiceNo.trim() ||
      linkedPoId ||
      (discountAmount && discountAmount !== '0') ||
      (taxAmount && taxAmount !== '0') ||
      (amountPaid && amountPaid !== '0') ||
      items.some((i) => Boolean(i.medicineId || i.batchNumber.trim()))
    );

    if (!hasData) return;

    setSaveStatus('saving');
    try {
      const validItems = items
        .filter((i) => Boolean(i.medicineId))
        .map((i) => {
          const q = parseFloat(i.quantity);
          const safeQty = isNaN(q) || q <= 0 ? 1 : q;
          return {
            medicineId: String(i.medicineId),
            batchNumber: i.batchNumber?.trim() || undefined,
            expiryDate: i.expiryDate || undefined,
            quantity: safeQty,
            receivedQuantity: safeQty,
            bonusQuantity: parseFloat(i.bonusQuantity) || 0,
            unitCost: parseFloat(i.unitCost) || 0,
            sellingPrice: parseFloat(i.sellingPrice) || 0
          };
        });

      const res: any = await apiClient.post('/purchases/grn/draft', {
        id: activeDraftId || undefined,
        supplierId: supplierId || undefined,
        supplierInvoiceNo: supplierInvoiceNo?.trim() || undefined,
        purchaseOrderId: linkedPoId || undefined,
        discountAmount: parseFloat(discountAmount) || 0,
        taxAmount: parseFloat(taxAmount) || 0,
        amountPaid: parseFloat(amountPaid) || 0,
        paymentMethod: paymentMethod || undefined,
        paymentReference: paymentReference?.trim() || undefined,
        items: validItems
      });

      if (res?.id) {
        setActiveDraftId(res.id.toString());
      }
      lastSyncedSnapshotRef.current = JSON.stringify({
        supplierId,
        supplierInvoiceNo,
        linkedPoId,
        discountAmount,
        taxAmount,
        amountPaid,
        paymentMethod,
        paymentReference,
        items
      });
      setSaveStatus('saved');
      if (onDraftSaved) onDraftSaved(res);
    } catch (err) {
      console.error('GRN Auto-save failed:', err);
      setSaveStatus('unsaved');
    }
  };

  // Debounced Auto-Save trigger on form modification
  useEffect(() => {
    if (!isOpen) return;

    const currentSnapshot = JSON.stringify({
      supplierId,
      supplierInvoiceNo,
      linkedPoId,
      discountAmount,
      taxAmount,
      amountPaid,
      paymentMethod,
      paymentReference,
      items
    });
    if (currentSnapshot === lastSyncedSnapshotRef.current) {
      return;
    }

    const hasData = Boolean(
      supplierId ||
      supplierInvoiceNo.trim() ||
      linkedPoId ||
      (discountAmount && discountAmount !== '0') ||
      (taxAmount && taxAmount !== '0') ||
      (amountPaid && amountPaid !== '0') ||
      items.some((i) => Boolean(i.medicineId || i.batchNumber.trim()))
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
  }, [supplierId, supplierInvoiceNo, linkedPoId, discountAmount, taxAmount, amountPaid, paymentMethod, paymentReference, items, isOpen]);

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
          const q = parseFloat(i.quantity);
          const safeQty = isNaN(q) || q <= 0 ? 1 : q;
          return {
            medicineId: String(i.medicineId),
            batchNumber: i.batchNumber?.trim() || undefined,
            expiryDate: i.expiryDate || undefined,
            quantity: safeQty,
            receivedQuantity: safeQty,
            bonusQuantity: parseFloat(i.bonusQuantity) || 0,
            unitCost: parseFloat(i.unitCost) || 0,
            sellingPrice: parseFloat(i.sellingPrice) || 0
          };
        });

      const res: any = await apiClient.post('/purchases/grn/draft', {
        id: activeDraftId || undefined,
        supplierId: supplierId || undefined,
        supplierInvoiceNo: supplierInvoiceNo?.trim() || undefined,
        purchaseOrderId: linkedPoId || undefined,
        discountAmount: parseFloat(discountAmount) || 0,
        taxAmount: parseFloat(taxAmount) || 0,
        amountPaid: parseFloat(amountPaid) || 0,
        paymentMethod: paymentMethod || undefined,
        paymentReference: paymentReference?.trim() || undefined,
        items: validItems
      });

      if (res?.id) {
        setActiveDraftId(res.id.toString());
      }
      lastSyncedSnapshotRef.current = JSON.stringify({
        supplierId,
        supplierInvoiceNo,
        linkedPoId,
        discountAmount,
        taxAmount,
        amountPaid,
        paymentMethod,
        paymentReference,
        items
      });
      setSaveStatus('saved');
      if (onDraftSaved) onDraftSaved(res);

      toast.success('Goods Received Note (GRN) draft saved! Opening POS Terminal...');
      onClose();
      navigate('/pos');
    } catch (err: any) {
      toast.error('Failed to save GRN draft before heading to POS: ' + (err.message || 'Error'));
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
          const med = localMedicines.find((m) => m.id?.toString() === value);
          if (med) {
            const cost = getMedicineCostPrice(med);
            const sell = getMedicineRetailPrice(med);
            if (cost > 0) updated.unitCost = cost.toString();
            if (sell > 0) updated.sellingPrice = sell.toString();
          } else {
            updated.unitCost = '';
            updated.sellingPrice = '';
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
    const sell = getMedicineRetailPrice(newMed);

    setItems((prev) => {
      const blankIdx = prev.findIndex((r) => !r.medicineId);
      if (blankIdx !== -1) {
        const copy = [...prev];
        copy[blankIdx] = {
          ...copy[blankIdx],
          medicineId: newMed.id.toString(),
          unitCost: cost > 0 ? cost.toString() : '',
          sellingPrice: sell > 0 ? sell.toString() : ''
        };
        return copy;
      }
      return [
        ...prev,
        {
          id: Date.now().toString(),
          medicineId: newMed.id.toString(),
          batchNumber: '',
          expiryDate: '',
          quantity: '100',
          bonusQuantity: '0',
          unitCost: cost > 0 ? cost.toString() : '',
          sellingPrice: sell > 0 ? sell.toString() : ''
        }
      ];
    });

    toast.success(`Medicine "${newMed.brandName || newMed.name}" added and selected in current GRN!`);
    if (onMedicineCreated) onMedicineCreated(newMed);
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
          po.items.map((pi: any, idx: number) => {
            const med = localMedicines.find((m) => m.id?.toString() === pi.medicineId?.toString());
            const cost = (pi.unitCost && Number(pi.unitCost) > 0)
              ? Number(pi.unitCost).toString()
              : (med && getMedicineCostPrice(med) > 0 ? getMedicineCostPrice(med).toString() : '');
            const sell = (pi.sellingPrice && Number(pi.sellingPrice) > 0)
              ? Number(pi.sellingPrice).toString()
              : (med && getMedicineRetailPrice(med) > 0 ? getMedicineRetailPrice(med).toString() : '');

            return {
              id: (Date.now() + idx).toString(),
              medicineId: pi.medicineId?.toString() || '',
              batchNumber: '',
              expiryDate: '',
              quantity: pi.orderedQuantity?.toString() || '100',
              bonusQuantity: '0',
              unitCost: cost,
              sellingPrice: sell
            };
          })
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

    const validItems = items.filter((i) => {
      const q = parseFloat(i.quantity);
      const c = parseFloat(i.unitCost);
      return Boolean(i.medicineId) && Boolean(i.batchNumber) && Boolean(i.expiryDate) && !isNaN(q) && q > 0 && !isNaN(c) && c >= 0;
    });

    if (validItems.length === 0) {
      toast.warning('Please enter at least one medicine with valid Batch #, Expiry Date, and Cost Price.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        draftId: activeDraftId || undefined,
        supplierId,
        supplierInvoiceNo,
        purchaseOrderId: linkedPoId || undefined,
        discountAmount: disc,
        taxAmount: tax,
        amountPaid: paid,
        paymentMethod: paid > 0 ? paymentMethod : undefined,
        paymentReference: paid > 0 ? paymentReference : undefined,
        items: validItems.map((i) => ({
          medicineId: i.medicineId,
          batchNumber: i.batchNumber.trim().toUpperCase(),
          expiryDate: i.expiryDate,
          receivedQuantity: parseFloat(i.quantity),
          quantity: parseFloat(i.quantity),
          bonusQuantity: parseFloat(i.bonusQuantity) || 0,
          unitCost: parseFloat(i.unitCost) || 0,
          sellingPrice: parseFloat(i.sellingPrice) || 0
        }))
      };

      await apiClient.post('/purchases/grn', payload);
      toast.success('Goods received note (GRN) and lot batches registered successfully!');
      onSuccess();
      onClose();

      // Reset Form
      setActiveDraftId(null);
      setSupplierId('');
      setSupplierInvoiceNo('');
      setLinkedPoId('');
      setDiscountAmount('0');
      setTaxAmount('0');
      setAmountPaid('0');
      setPaymentReference('');
      setItems([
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
      setSaveStatus('idle');
    } catch (err: any) {
      toast.error(err.message || 'Failed to receive goods.');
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
      <Modal isOpen={isOpen} onClose={handleSafeClose} title="Purchase Invoice Entry & Goods Received (GRN)" maxWidth="4xl">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Top Auto-Save Indicator Bar */}
          <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeDraftId ? 'Draft Goods Received Note (GRN)' : 'New Goods Received Note'}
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

          {/* Top Form Fields: Supplier & Invoice Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                Select Supplier / Distributor *
              </label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl"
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
                  .filter((p) => p.status === 'ORDERED' || p.status === 'APPROVED' || p.status === 'PENDING')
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
                Delivered Medicines &amp; Batch Information ({items.length} Lines)
              </h4>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setIsAddMedicineOpen(true)}
                  className="gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Medicine</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleAddItemRow}
                  className="gap-1 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Row</span>
                </Button>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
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
                  {items.map((it) => {
                    const selectedMed = localMedicines.find((m) => m.id?.toString() === it.medicineId);
                    const masterCost = getMedicineCostPrice(selectedMed);
                    const masterSell = getMedicineRetailPrice(selectedMed);
                    const bQty = parseFloat(it.quantity) || 0;
                    const cPrice = parseFloat(it.unitCost) || 0;
                    const lineTotal = bQty * cPrice;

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
                            {localMedicines.map((m) => {
                              const cost = getMedicineCostPrice(m);
                              return (
                                <option key={m.id} value={m.id}>
                                  {m.brandName || m.name} ({m.strength}) {cost > 0 ? `• Cost: ${formatLKR(cost)}` : '• Cost: N/A'}
                                </option>
                              );
                            })}
                          </select>
                          {selectedMed && (
                            <div className="mt-1 flex items-center justify-between text-[10px]">
                              <span className="text-slate-400">
                                Ref Cost: <strong className={masterCost > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500"}>{masterCost > 0 ? formatLKR(masterCost) : 'None'}</strong>
                              </span>
                              {masterSell > 0 && (
                                <span className="text-slate-400">
                                  Retail: {formatLKR(masterSell)}
                                </span>
                              )}
                            </div>
                          )}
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
                            className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono font-bold text-right"
                            required
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={it.sellingPrice}
                            onChange={(e) => handleItemChange(it.id, 'sellingPrice', e.target.value)}
                            className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-mono font-bold text-right text-emerald-600"
                            required
                          />
                        </td>
                        <td className="p-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                          {formatLKR(lineTotal)}
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(it.id)}
                            disabled={items.length <= 1}
                            className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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

          {/* Bottom Financial Reconciliation & Settlement */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            {/* Left: Invoice Deductions & Intake Payment */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-500 mb-0.5">Special Discount ({ENV.DEFAULT_CURRENCY})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-0.5">Invoice Tax / VAT ({ENV.DEFAULT_CURRENCY})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(e.target.value)}
                    className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs"
                  />
                </div>
              </div>

              <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-2">
                <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5" />
                  Initial Settlement on Delivery (Optional)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 text-[11px] mb-0.5">Amount Paid Now ({ENV.DEFAULT_CURRENCY})</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-[11px] mb-0.5">Payment Method</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as any)}
                      className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg text-xs"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CHEQUE">Company Cheque</option>
                      <option value="CASH">Till Cash</option>
                    </select>
                  </div>
                </div>
              </div>

              {paid > 0 && (
                <div>
                  <input
                    type="text"
                    placeholder="Payment / Cheque / Transfer Ref #"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-lg font-mono text-xs"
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
                type="submit"
                disabled={isSubmitting || isNavigatingToPos}
                className="gap-2"
              >
                <Truck className="w-4 h-4" />
                <span>{isSubmitting ? 'Receiving Goods...' : 'Confirm Goods Received (Post GRN)'}</span>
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
                You have recent changes in this GRN that haven't finished saving yet. Would you like to save them to your draft now before closing?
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
                  toast.success('GRN draft saved successfully');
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
