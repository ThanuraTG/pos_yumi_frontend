import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';
import {
  PackageCheck,
  MapPin,
  Warehouse,
  ThermometerSnowflake,
  TrendingUp,
  Tag,
  AlertCircle,
  Calendar,
  Layers,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';

interface UpdateBatchStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: any;
  onSuccess: () => void;
}

export const UpdateBatchStockModal: React.FC<UpdateBatchStockModalProps> = ({
  isOpen,
  onClose,
  batch,
  onSuccess
}) => {
  const [quantityOnHand, setQuantityOnHand] = useState<string>('0');
  const [reason, setReason] = useState<string>('Physical Count Variance / Shelf Verification');
  const [notes, setNotes] = useState<string>('');

  // Storage details
  const [rackLocation, setRackLocation] = useState<string>('');
  const [warehouseLocation, setWarehouseLocation] = useState<string>('');
  const [storageCondition, setStorageCondition] = useState<string>('');

  // Commercial Pricing
  const [costPrice, setCostPrice] = useState<string>('');
  const [sellingPrice, setSellingPrice] = useState<string>('');
  const [wholesalePrice, setWholesalePrice] = useState<string>('');

  // Batch Lifecycle
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [mfgDate, setMfgDate] = useState<string>('');
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [status, setStatus] = useState<string>('ACTIVE');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (batch) {
      setQuantityOnHand(batch.quantityOnHand !== undefined ? String(batch.quantityOnHand) : '0');
      setReason('Physical Count Variance / Shelf Verification');
      setNotes('');

      setRackLocation(batch.rackLocation || batch.medicine?.rackLocation || '');
      setWarehouseLocation(batch.warehouseLocation || batch.medicine?.warehouseLocation || '');
      setStorageCondition(batch.storageCondition || batch.medicine?.storageCondition || 'Store below 25°C (Cool & Dry Place)');

      setCostPrice(batch.costPrice !== undefined ? String(batch.costPrice) : '');
      setSellingPrice(batch.sellingPrice !== undefined ? String(batch.sellingPrice) : '');
      setWholesalePrice(batch.medicine?.wholesalePrice !== undefined && batch.medicine?.wholesalePrice !== null ? String(batch.medicine.wholesalePrice) : '');

      setBatchNumber(batch.batchNumber || '');
      setMfgDate(batch.mfgDate ? new Date(batch.mfgDate).toISOString().split('T')[0] : '');
      setExpiryDate(batch.expiryDate ? new Date(batch.expiryDate).toISOString().split('T')[0] : '');
      setStatus(batch.status || 'ACTIVE');
    }
  }, [batch]);

  if (!batch) return null;

  const currentQty = Number(batch.quantityOnHand || 0);
  const enteredQty = isNaN(parseFloat(quantityOnHand)) ? 0 : parseFloat(quantityOnHand);
  const qtyDiff = enteredQty - currentQty;

  const parsedCost = parseFloat(costPrice) || 0;
  const parsedRetail = parseFloat(sellingPrice) || 0;
  const unitMargin = parsedRetail - parsedCost;
  const markupPct = parsedCost > 0 ? ((unitMargin / parsedCost) * 100).toFixed(1) : '0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(parseFloat(quantityOnHand)) || enteredQty < 0) {
      toast.warning('Quantity on hand must be a valid non-negative number.');
      return;
    }
    if (parsedCost < 0 || parsedRetail < 0) {
      toast.warning('Cost price and selling price cannot be negative.');
      return;
    }
    if (!expiryDate) {
      toast.warning('Expiry date is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        quantityOnHand: enteredQty,
        reason: notes ? `${reason} - ${notes}` : reason,
        rackLocation: rackLocation.trim() || undefined,
        warehouseLocation: warehouseLocation.trim() || undefined,
        storageCondition: storageCondition.trim() || undefined,
        costPrice: parsedCost,
        sellingPrice: parsedRetail,
        wholesalePrice: wholesalePrice ? parseFloat(wholesalePrice) : undefined,
        status,
        batchNumber: batchNumber.trim().toUpperCase() || undefined,
        mfgDate: mfgDate || undefined,
        expiryDate
      };

      await apiClient.patch(`/batches/${batch.id}`, payload);
      toast.success('Batch stock and storage details updated successfully!');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update batch details');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Batch Stock & Storage Details"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Medicine & Batch Identification Banner */}
        <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-slate-800 dark:to-slate-800/80 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  {batch.medicine?.brandName || batch.medicine?.name}
                </h3>
                <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold rounded-md">
                  {batch.medicine?.skuCode || 'SKU'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {batch.medicine?.name} • {batch.medicine?.strength} • {batch.medicine?.dosageForm}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-mono font-bold text-xs rounded-xl shadow-xs text-emerald-700 dark:text-emerald-300">
                Lot #{batch.batchNumber}
              </span>
              <span className={`px-2 py-1 text-[11px] font-bold rounded-lg ${
                status === 'ACTIVE'
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : status === 'QUARANTINED'
                  ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  : 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
              }`}>
                {status}
              </span>
            </div>
          </div>
        </div>

        {/* SECTION 1: Real-Time Stock Count & Quantity Adjustment */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-emerald-600" />
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                1. Stock Inventory & On-Hand Units
              </h4>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              Current Live: <strong className="font-mono text-slate-800 dark:text-slate-200">{currentQty.toLocaleString()} units</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                New Counted Stock Quantity (Units) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={quantityOnHand}
                onChange={(e) => setQuantityOnHand(e.target.value)}
                placeholder="Counted quantity"
                className="w-full px-3 py-2 text-base font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Variance calculation card */}
            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500 font-medium">Stock Variance (Δ)</p>
                <p className={`text-sm font-extrabold font-mono mt-0.5 ${
                  qtyDiff > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : qtyDiff < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500'
                }`}>
                  {qtyDiff > 0 ? `+${qtyDiff.toLocaleString()}` : qtyDiff < 0 ? qtyDiff.toLocaleString() : '0'} units
                </p>
              </div>
              <span className={`text-[11px] px-2 py-1 rounded font-bold ${
                qtyDiff > 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : qtyDiff < 0
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}>
                {qtyDiff > 0 ? 'Stock Addition' : qtyDiff < 0 ? 'Stock Reduction' : 'Unchanged'}
              </span>
            </div>
          </div>

          {qtyDiff !== 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Stock Change *
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="Physical Count Variance / Shelf Verification">Physical Count Variance / Shelf Verification</option>
                  <option value="Goods Received / Opening Stock Addition">Goods Received / Opening Stock Addition</option>
                  <option value="Damaged Stock Write-Off">Damaged Stock Write-Off</option>
                  <option value="Expired Stock Removal">Expired Stock Removal</option>
                  <option value="Shelf Location Transfer & Recount">Shelf Location Transfer & Recount</option>
                  <option value="Inventory Officer Correction">Inventory Officer Correction</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Audit Memo / Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Recounted by pharmacist / damaged packaging"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: Storage & Warehouse Location Details */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
            <MapPin className="w-4 h-4 text-sky-600" />
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
              2. Storage & Location Specifications
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Shelf / Rack Location
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. Shelf A-2, Rack 4"
                  value={rackLocation}
                  onChange={(e) => setRackLocation(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Warehouse / Store Zone
              </label>
              <div className="relative">
                <Warehouse className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. Main Store, Cold Room"
                  value={warehouseLocation}
                  onChange={(e) => setWarehouseLocation(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Storage Condition & Temp
              </label>
              <div className="relative">
                <ThermometerSnowflake className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <select
                  value={storageCondition}
                  onChange={(e) => setStorageCondition(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="Store below 25°C (Cool & Dry Place)">Store below 25°C (Cool & Dry Place)</option>
                  <option value="Room Temperature (15°C - 25°C)">Room Temperature (15°C - 25°C)</option>
                  <option value="Refrigerated (2°C - 8°C Cold Chain)">Refrigerated (2°C - 8°C Cold Chain)</option>
                  <option value="Store below 30°C">Store below 30°C</option>
                  <option value="Store below 20°C (Air Conditioned)">Store below 20°C (Air Conditioned)</option>
                  <option value="Protect from Direct Sunlight & Moisture">Protect from Direct Sunlight & Moisture</option>
                  <option value="Frozen (-20°C)">Frozen (-20°C)</option>
                  {storageCondition && ![
                    'Store below 25°C (Cool & Dry Place)',
                    'Room Temperature (15°C - 25°C)',
                    'Refrigerated (2°C - 8°C Cold Chain)',
                    'Store below 30°C',
                    'Store below 20°C (Air Conditioned)',
                    'Protect from Direct Sunlight & Moisture',
                    'Frozen (-20°C)'
                  ].includes(storageCondition) && (
                    <option value={storageCondition}>{storageCondition}</option>
                  )}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: Commercial Pricing & Margins */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                3. Commercial Pricing & Profit Margins ({ENV.DEFAULT_CURRENCY})
              </h4>
            </div>
            {parsedCost > 0 && parsedRetail > 0 && (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                Markup: {markupPct}% | Margin: {formatLKR(unitMargin)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Purchase Price (Cost) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Retail / Selling Price *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-emerald-700 dark:text-emerald-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Wholesale Price
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={wholesalePrice}
                onChange={(e) => setWholesalePrice(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: Batch Lifecycle & Expiry */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
            <Calendar className="w-4 h-4 text-amber-600" />
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
              4. Batch Numbers, Dates & Status
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Batch / Lot # *
              </label>
              <input
                type="text"
                required
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g. B-2026-X1"
                className="w-full px-3 py-2 text-xs font-mono font-bold uppercase bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mfg Date
              </label>
              <input
                type="date"
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Expiry Date *
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold text-rose-600 dark:text-rose-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Batch Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="ACTIVE">ACTIVE (Dispensing)</option>
                <option value="QUARANTINED">QUARANTINED (Hold)</option>
                <option value="EXPIRED">EXPIRED (Disposed)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            <PackageCheck className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving Updates...' : 'Save Stock & Storage Updates'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
