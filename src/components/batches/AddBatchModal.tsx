import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { Calendar, DollarSign, MapPin, Tag } from 'lucide-react';
import { toast } from '../../stores/useToastStore';

interface AddBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicines: any[];
  onSuccess: () => void;
}

export const AddBatchModal: React.FC<AddBatchModalProps> = ({
  isOpen,
  onClose,
  medicines,
  onSuccess
}) => {
  const [medicineId, setMedicineId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [rackLocation, setRackLocation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedMed = medicines.find((m) => m.id?.toString() === medicineId?.toString());

  const handleMedicineChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setMedicineId(id);
    const med = medicines.find((m) => m.id?.toString() === id);
    if (med) {
      if (med.purchasePrice) setCostPrice(med.purchasePrice.toString());
      if (med.sellingPrice) setSellingPrice(med.sellingPrice.toString());
      if (med.rackLocation) setRackLocation(med.rackLocation);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicineId || !batchNumber || !expiryDate || !costPrice || !sellingPrice || !quantity) {
      toast.warning('Please fill all mandatory fields (Medicine, Batch #, Expiry Date, Prices, and Quantity)');
      return;
    }

    const exp = new Date(expiryDate);
    if (exp <= new Date()) {
      toast.warning('Expiry date must be in the future.');
      return;
    }

    if (mfgDate) {
      const mfg = new Date(mfgDate);
      if (mfg >= exp) {
        toast.warning('Manufacturing date must be earlier than the expiry date.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await apiClient.post('/batches', {
        medicineId,
        batchNumber: batchNumber.trim().toUpperCase(),
        mfgDate: mfgDate || undefined,
        expiryDate,
        costPrice: parseFloat(costPrice),
        sellingPrice: parseFloat(sellingPrice),
        quantityOnHand: parseFloat(quantity),
        rackLocation: rackLocation.trim() || undefined
      });

      // Reset form
      setMedicineId('');
      setBatchNumber('');
      setMfgDate('');
      setExpiryDate('');
      setCostPrice('');
      setSellingPrice('');
      setQuantity('');
      setRackLocation('');
      toast.success('Batch created successfully!');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create batch');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Medicine Batch / Opening Stock" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Medicine Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Select Target Medicine *
          </label>
          <select
            value={medicineId}
            onChange={handleMedicineChange}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            required
          >
            <option value="">-- Choose Medicine from Catalog --</option>
            {medicines.map((m: any) => (
              <option key={m.id} value={m.id}>
                {m.brandName || m.name} ({m.strength || m.dosageForm}) - SKU: {m.skuCode}
              </option>
            ))}
          </select>
        </div>

        {/* Selected Medicine Info Banner */}
        {selectedMed && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs space-y-1">
            <div className="flex justify-between font-bold text-emerald-900 dark:text-emerald-200">
              <span>{selectedMed.name} ({selectedMed.brandName})</span>
              <span className="font-mono">{selectedMed.skuCode}</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-emerald-700 dark:text-emerald-400 text-[11px]">
              <span>Form: <strong>{selectedMed.dosageForm}</strong></span>
              <span>Reorder Level: <strong>{selectedMed.reorderLevel || 50} units</strong></span>
              {selectedMed.wholesalePrice && (
                <span>Wholesale Price: <strong>{formatLKR(selectedMed.wholesalePrice)}</strong></span>
              )}
              {selectedMed.rackLocation && (
                <span>Default Shelf: <strong>{selectedMed.rackLocation}</strong></span>
              )}
            </div>
          </div>
        )}

        {/* Batch Number & Rack Location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Batch Number (Lot #) *"
            required
            placeholder="e.g. B-2026-X99"
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value)}
          />
          <Input
            label="Storage Shelf / Rack Location"
            placeholder="e.g. Shelf A-3, Cold Room"
            value={rackLocation}
            onChange={(e) => setRackLocation(e.target.value)}
          />
        </div>

        {/* Manufacturing & Expiry Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Manufacturing Date (MFG)"
            type="date"
            value={mfgDate}
            onChange={(e) => setMfgDate(e.target.value)}
          />
          <Input
            label="Expiry Date (EXP) *"
            type="date"
            required
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
        </div>

        {/* Cost, Selling, and Quantity */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Purchase Price (Cost) *"
            type="number"
            step="0.01"
            required
            placeholder="0.00"
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
          />
          <Input
            label="Selling / Retail Price *"
            type="number"
            step="0.01"
            required
            placeholder="0.00"
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
          />
          <Input
            label="Initial Stock Quantity *"
            type="number"
            step="1"
            required
            placeholder="100"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>

        {/* Margin Preview */}
        {costPrice && sellingPrice && (
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>
              Unit Margin: <strong>{formatLKR(Number(sellingPrice) - Number(costPrice))}</strong>
            </span>
            <span className={Number(sellingPrice) >= Number(costPrice) ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
              Markup: {Number(costPrice) > 0 ? (((Number(sellingPrice) - Number(costPrice)) / Number(costPrice)) * 100).toFixed(1) : 0}%
            </span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating Batch...' : 'Save Batch & Register Stock'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

