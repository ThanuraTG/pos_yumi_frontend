import React, { useState, useEffect } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { RotateCcw, AlertTriangle } from 'lucide-react';
import { toast } from '../../stores/useToastStore';

interface StockReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: any;
  batches: any[];
  onSuccess: () => void;
}

const RETURN_REASONS = [
  'Damaged / Broken packaging',
  'Near Expiry / Expired Lot recall',
  'NMRA batch quality recall',
  'Supplier overstock exchange',
  'Defective batch / Precipitation'
];

export const StockReturnModal: React.FC<StockReturnModalProps> = ({
  isOpen,
  onClose,
  batch,
  batches,
  onSuccess
}) => {
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [returnQuantity, setReturnQuantity] = useState('');
  const [reasonCategory, setReasonCategory] = useState(RETURN_REASONS[0]);
  const [customNotes, setCustomNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (batch) {
        setSelectedBatchId(batch.id?.toString());
        setReturnQuantity(batch.quantityOnHand?.toString() || '1');
      } else if (batches.length > 0) {
        setSelectedBatchId(batches[0].id?.toString());
        setReturnQuantity(batches[0].quantityOnHand?.toString() || '1');
      }
      setCustomNotes('');
    }
  }, [isOpen, batch, batches]);

  const activeBatch = batches.find((b) => b.id?.toString() === selectedBatchId?.toString()) || batch;
  const currentAvailable = Number(activeBatch?.quantityOnHand || 0);

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(returnQuantity);
    if (!selectedBatchId || isNaN(qty) || qty <= 0) {
      toast.warning('Please enter a valid return quantity.');
      return;
    }

    if (qty > currentAvailable) {
      toast.warning(`Cannot return more than current stock on hand (${currentAvailable} units).`);
      return;
    }

    const fullReason = `${reasonCategory}${customNotes ? ` - ${customNotes.trim()}` : ''}`;

    setIsSubmitting(true);
    try {
      await apiClient.post('/batches/return-supplier', {
        batchId: selectedBatchId,
        quantity: qty,
        reason: fullReason
      });
      toast.success(`Returned ${qty} units to supplier successfully!`);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to process supplier return');
    } finally {
      setIsSubmitting(false);
    }
  };

  const returnCostTotal = activeBatch ? Number(returnQuantity || 0) * Number(activeBatch.costPrice || 0) : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Stock Return to Supplier (Debit / Credit)" maxWidth="md">
      <form onSubmit={handleReturn} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Select Batch to Return
          </label>
          <select
            value={selectedBatchId}
            onChange={(e) => {
              setSelectedBatchId(e.target.value);
              const b = batches.find((x) => x.id?.toString() === e.target.value);
              if (b) setReturnQuantity(b.quantityOnHand?.toString() || '1');
            }}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
            required
          >
            {batches.map((b: any) => (
              <option key={b.id} value={b.id}>
                {b.medicine?.brandName || b.medicine?.name} | Batch: {b.batchNumber} | Available: {b.quantityOnHand} units
              </option>
            ))}
          </select>
        </div>

        {activeBatch && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl text-xs space-y-1.5 border border-amber-200 dark:border-amber-800/40">
            <div className="flex justify-between font-bold text-amber-900 dark:text-amber-200">
              <span>{activeBatch.medicine?.brandName || activeBatch.medicine?.name}</span>
              <span>Available: <strong>{currentAvailable} units</strong></span>
            </div>
            <div className="flex justify-between text-amber-700 dark:text-amber-400 text-[11px]">
              <span>Batch #{activeBatch.batchNumber}</span>
              <span>Cost: {formatLKR(activeBatch.costPrice)}/unit</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Quantity to Return *"
            type="number"
            step="1"
            max={currentAvailable}
            min={1}
            required
            value={returnQuantity}
            onChange={(e) => setReturnQuantity(e.target.value)}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Return Reason Category *
            </label>
            <select
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
            >
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>

        <Input
          label="Supplier Ref # / Return Authorisation Notes"
          placeholder="e.g. RMA #49281, returned via sales rep Mr. Perera"
          value={customNotes}
          onChange={(e) => setCustomNotes(e.target.value)}
        />

        {returnCostTotal > 0 && (
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>Total Value Credited at Cost:</span>
            <span className="font-bold text-rose-600 text-sm font-mono">{formatLKR(returnCostTotal)}</span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} variant="danger" className="gap-2">
            <RotateCcw className="w-4 h-4" />
            <span>{isSubmitting ? 'Processing...' : 'Confirm Supplier Return'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};

