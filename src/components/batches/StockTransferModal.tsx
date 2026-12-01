import React, { useState, useEffect } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';
import { apiClient } from '../../services/api.client';
import { ArrowRightLeft, MapPin } from 'lucide-react';
import { toast } from '../../stores/useToastStore';

interface StockTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: any;
  batches: any[];
  onSuccess: () => void;
}

const PRESET_LOCATIONS = [
  'Dispensary Shelf A-1',
  'Dispensary Shelf B-2',
  'Dispensary Counter 1',
  'Main Warehouse Rack 01',
  'Main Warehouse Rack 02',
  'Cold Storage / Refrigerator (2-8°C)',
  'Emergency Care Trolley',
  'Controlled Drug Safe'
];

export const StockTransferModal: React.FC<StockTransferModalProps> = ({
  isOpen,
  onClose,
  batch,
  batches,
  onSuccess
}) => {
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [targetLocation, setTargetLocation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (batch) {
        setSelectedBatchId(batch.id?.toString());
        setTargetLocation(batch.rackLocation || '');
      } else if (batches.length > 0) {
        setSelectedBatchId(batches[0].id?.toString());
        setTargetLocation(batches[0].rackLocation || '');
      }
    }
  }, [isOpen, batch, batches]);

  const activeBatch = batches.find((b) => b.id?.toString() === selectedBatchId?.toString()) || batch;

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchId || !targetLocation.trim()) {
      toast.warning('Please specify the new destination location.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.patch(`/batches/${selectedBatchId}/transfer-location`, {
        rackLocation: targetLocation.trim()
      });
      toast.success(`Batch relocated to "${targetLocation.trim()}" successfully!`);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to transfer batch location');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Stock Transfer & Location Relocation" maxWidth="md">
      <form onSubmit={handleTransfer} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Select Batch to Relocate
          </label>
          <select
            value={selectedBatchId}
            onChange={(e) => {
              setSelectedBatchId(e.target.value);
              const b = batches.find((x) => x.id?.toString() === e.target.value);
              if (b) setTargetLocation(b.rackLocation || '');
            }}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
            required
          >
            {batches.map((b: any) => (
              <option key={b.id} value={b.id}>
                {b.medicine?.brandName || b.medicine?.name} | Batch: {b.batchNumber} | Loc: {b.rackLocation || 'Unassigned'} ({b.quantityOnHand} units)
              </option>
            ))}
          </select>
        </div>

        {activeBatch && (
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs space-y-2 border border-slate-200 dark:border-slate-700">
            <div className="flex justify-between font-bold text-slate-900 dark:text-white">
              <span>{activeBatch.medicine?.brandName || activeBatch.medicine?.name}</span>
              <span className="font-mono text-emerald-600">{activeBatch.quantityOnHand} units on hand</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Current Location: <strong className="text-slate-700 dark:text-slate-200">{activeBatch.rackLocation || 'Unassigned'}</strong></span>
            </div>
          </div>
        )}

        <div>
          <Input
            label="New Shelf / Storage Rack / Counter Location *"
            required
            placeholder="e.g. Dispensary Counter 1, Rack C-4"
            value={targetLocation}
            onChange={(e) => setTargetLocation(e.target.value)}
          />

          <div className="mt-2">
            <p className="text-[11px] text-slate-400 font-medium mb-1.5">Quick Location Presets:</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setTargetLocation(loc)}
                  className="px-2.5 py-1 text-[11px] bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 rounded-lg text-slate-600 dark:text-slate-300 font-medium transition-colors"
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            <ArrowRightLeft className="w-4 h-4" />
            <span>{isSubmitting ? 'Relocating...' : 'Complete Transfer'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};

