import React, { useState } from 'react';
import { Search, Barcode, AlertCircle, Plus, Layers, Sparkles } from 'lucide-react';
import { Medicine } from '../../types';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { useCartStore } from '../../stores/useCartStore';
import { toast } from '../../stores/useToastStore';
import { Badge } from '../common/Badge';
import { BatchSelectionModal } from './BatchSelectionModal';

interface PosCatalogGridProps {
  medicines: Medicine[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isLoading: boolean;
}

export const PosCatalogGrid: React.FC<PosCatalogGridProps> = ({
  medicines,
  searchQuery,
  onSearchChange,
  isLoading
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [batchModalMedicine, setBatchModalMedicine] = useState<any>(null);
  const addItem = useCartStore((state) => state.addItem);

  const categories = ['ALL', 'TABLETS', 'CAPSULES', 'SYRUPS', 'INJECTIONS', 'TOPICALS'];

  const now = new Date();

  const handleMedicineClick = (med: Medicine) => {
    const validBatches = (med.batches || [])
      .filter((b: any) => b.status === 'ACTIVE' && Number(b.quantityOnHand) > 0 && new Date(b.expiryDate) > now)
      .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

    if (validBatches.length === 0) {
      toast.warning(`No active stock batches available for ${med.brandName}`, 'Stock Unavailable');
      return;
    }

    // Earliest FEFO batch is first
    const fefoBatch = validBatches[0];

    addItem({
      medicineId: med.id,
      medicineName: med.name,
      brandName: med.brandName,
      batchId: fefoBatch.id,
      batchNumber: fefoBatch.batchNumber,
      expiryDate: fefoBatch.expiryDate,
      quantity: 1,
      availableStock: Number(fefoBatch.quantityOnHand),
      prescriptionRequired: med.prescriptionRequired,
      unitName: med.baseUnit || 'Unit',
      baseUnitFactor: 1,
      baseUnitPrice: Number(fefoBatch.sellingPrice),
      availableUnits: med.units || [],
      unitPrice: Number(fefoBatch.sellingPrice),
      unitCost: Number(fefoBatch.costPrice),
      discountPercentage: 0
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100/60 dark:bg-slate-900/40 p-4 border-r border-slate-200 dark:border-slate-800">
      {/* Search Bar Header */}
      <div className="flex items-center gap-3 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            id="pos-main-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Scan barcode or type brand / generic name (F1)..."
            className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
            autoFocus
          />
        </div>
        <div className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold whitespace-nowrap">
          <Barcode className="w-4 h-4" />
          <span>Scanner Ready</span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Product Catalog Grid */}
      <div className="flex-1 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="flex items-center justify-center h-64 text-slate-400">
            Searching medicine inventory...
          </div>
        ) : medicines.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-2">
            <AlertCircle className="w-8 h-8 opacity-40" />
            <p className="text-sm">No matching active medicines found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {medicines.map((med) => {
              const activeBatches = (med.batches || [])
                .filter((b: any) => b.status === 'ACTIVE' && Number(b.quantityOnHand) > 0 && new Date(b.expiryDate) > now)
                .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

              const activeBatch = activeBatches[0];
              const totalStock = activeBatches.reduce((sum, b) => sum + Number(b.quantityOnHand), 0);

              return (
                <div
                  key={med.id}
                  className="group bg-white dark:bg-slate-800/90 rounded-xl p-3 border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-md hover:border-emerald-500 dark:hover:border-emerald-500 transition-all flex flex-col justify-between"
                >
                  <div onClick={() => handleMedicineClick(med)} className="cursor-pointer">
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-emerald-600 transition-colors">
                        {med.brandName}
                      </h4>
                      {med.prescriptionRequired && (
                        <Badge variant="warning" className="text-[10px] px-1 py-0">Rx</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">{med.name} • {med.strength}</p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center justify-between">
                      <div onClick={() => handleMedicineClick(med)} className="cursor-pointer">
                        <p className="text-xs text-slate-400">
                          Stock: <span className="font-semibold text-slate-700 dark:text-slate-300">{totalStock}</span>
                        </p>
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-0.5">
                          <span>FEFO Exp:</span>
                          <span className="font-medium">{formatDate(activeBatch?.expiryDate)}</span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                          {formatLKR(activeBatch?.sellingPrice || 0)}
                        </p>
                      </div>
                    </div>

                    {/* Batch Selector & Quick Add Toolbar */}
                    <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-dashed border-slate-100 dark:border-slate-700/40">
                      <button
                        type="button"
                        onClick={() => handleMedicineClick(med)}
                        className="flex-1 py-1 px-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1"
                        title="Add earliest FEFO batch"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Auto FEFO</span>
                      </button>

                      {activeBatches.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setBatchModalMedicine(med)}
                          className="py-1 px-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1"
                          title="Choose specific batch"
                        >
                          <Layers className="w-3 h-3 text-slate-400" />
                          <span>Batches ({activeBatches.length})</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Batch Selection Modal */}
      {batchModalMedicine && (
        <BatchSelectionModal
          isOpen={!!batchModalMedicine}
          onClose={() => setBatchModalMedicine(null)}
          medicine={batchModalMedicine}
        />
      )}
    </div>
  );
};
