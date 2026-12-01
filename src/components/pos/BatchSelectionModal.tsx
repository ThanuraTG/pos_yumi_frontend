import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { useCartStore } from '../../stores/useCartStore';
import { toast } from '../../stores/useToastStore';
import { Layers, Calendar, MapPin, CheckCircle, Flame, Plus } from 'lucide-react';

interface BatchSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicine: any;
}

export const BatchSelectionModal: React.FC<BatchSelectionModalProps> = ({
  isOpen,
  onClose,
  medicine
}) => {
  const addItem = useCartStore((state) => state.addItem);
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedUnit, setSelectedUnit] = useState<any>(null);

  useEffect(() => {
    setQuantity(1);
    setSelectedUnit(null);
  }, [medicine?.id, isOpen]);

  if (!medicine) return null;

  const now = new Date();
  const activeBatches = (medicine.batches || [])
    .filter((b: any) => b.status === 'ACTIVE' && Number(b.quantityOnHand) > 0 && new Date(b.expiryDate) > now)
    .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

  const fefoBatch = activeBatches[0];

  const packagingUnits = medicine.units || [];

  const handleSelectAndAdd = (batch: any) => {
    const unitFactor = selectedUnit ? Number(selectedUnit.baseUnitFactor || 1) : 1;
    const unitName = selectedUnit ? selectedUnit.unitName : medicine.baseUnit || 'Unit';
    const unitPrice = Number(batch.sellingPrice) * unitFactor;
    const unitCost = Number(batch.costPrice) * unitFactor;
    const availableBaseUnits = Number(batch.quantityOnHand || 0);
    const maxUnits = Math.floor(availableBaseUnits / unitFactor);

    if (maxUnits <= 0) {
      toast.warning(`Insufficient stock in batch ${batch.batchNumber} for 1 ${unitName}`);
      return;
    }

    const safeQty = Math.min(Math.max(1, quantity), maxUnits);
    if (quantity > maxUnits) {
      toast.warning(`Adjusted quantity to maximum available (${maxUnits} ${unitName})`);
    }

    addItem({
      medicineId: medicine.id,
      medicineName: medicine.name,
      brandName: medicine.brandName,
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      quantity: safeQty,
      availableStock: availableBaseUnits,
      prescriptionRequired: medicine.prescriptionRequired,
      unitId: selectedUnit?.id ? String(selectedUnit.id) : undefined,
      unitName,
      baseUnitFactor: unitFactor,
      baseUnitPrice: Number(batch.sellingPrice),
      availableUnits: packagingUnits,
      unitPrice,
      unitCost,
      discountPercentage: 0
    });

    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Medicine Batch (Manual & FEFO)" maxWidth="lg">
      <div className="space-y-4 text-xs">
        {/* Medicine Summary */}
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/40 flex justify-between items-center">
          <div>
            <h4 className="font-bold text-sm text-emerald-950 dark:text-emerald-100">
              {medicine.brandName} ({medicine.name})
            </h4>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
              {medicine.strength} • {medicine.dosageForm} • Base Unit: {medicine.baseUnit || 'Tablet'}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-200">
              {activeBatches.length} Active Batches
            </span>
          </div>
        </div>

        {/* Packaging Unit Selection */}
        {packagingUnits.length > 0 && (
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Select Dispensing Unit:</label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedUnit(null)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  !selectedUnit
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Base ({medicine.baseUnit || 'Unit'})
              </button>
              {packagingUnits.map((u: any) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedUnit(u)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    selectedUnit?.id === u.id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {u.unitName} (x{Number(u.baseUnitFactor)})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quantity Stepper */}
        <div className="flex items-center gap-3">
          <label className="text-slate-500 font-semibold whitespace-nowrap">Quantity to Add:</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold hover:bg-slate-200"
            >
              -
            </button>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-16 px-2 py-1.5 text-center font-bold font-mono border rounded-lg bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold hover:bg-slate-200"
            >
              +
            </button>
          </div>
        </div>

        {/* Batches Table / Cards */}
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {activeBatches.length === 0 ? (
            <p className="text-center py-6 text-slate-400">
              No active batches with available stock for this medicine.
            </p>
          ) : (
            activeBatches.map((b: any, index: number) => {
              const isFefo = index === 0;
              const expDate = new Date(b.expiryDate);
              const diffDays = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 3600 * 24));
              const isNear = diffDays <= 60;

              return (
                <div
                  key={b.id}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isFefo
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                      : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                        {b.batchNumber}
                      </span>
                      {isFefo && (
                        <span className="px-2 py-0.5 bg-emerald-600 text-white rounded font-black text-[10px] tracking-wide">
                          FEFO Recommended #1
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-500 text-[11px]">
                      <span>
                        Exp: <strong className="text-slate-800 dark:text-slate-200">{formatDate(b.expiryDate)}</strong>
                      </span>
                      {isNear && (
                        <span className="text-amber-600 font-semibold flex items-center gap-0.5">
                          <Flame className="w-3 h-3" /> ({diffDays}d remaining)
                        </span>
                      )}
                      <span>
                        Stock: <strong className="text-emerald-600 font-mono">{b.quantityOnHand}</strong> units
                      </span>
                      <span>
                        Loc: <strong>{b.rackLocation || 'Shelf'}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="text-right flex items-center gap-3">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white font-mono">
                        {formatLKR(Number(b.sellingPrice) * (selectedUnit ? Number(selectedUnit.baseUnitFactor) : 1))}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        per {selectedUnit ? selectedUnit.unitName : medicine.baseUnit || 'unit'}
                      </p>
                    </div>

                    <Button
                      size="sm"
                      onClick={() => handleSelectAndAdd(b)}
                      className={isFefo ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};

