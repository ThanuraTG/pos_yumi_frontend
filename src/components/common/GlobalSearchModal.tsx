import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Pill, ArrowRight, X, Layers, AlertCircle } from 'lucide-react';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { useCartStore } from '../../stores/useCartStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { toast } from '../../stores/useToastStore';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const addItem = useCartStore((s) => s.addItem);
  const user = useAuthStore((s) => s.user);
  const canCreateSale = Boolean(
    user?.roles?.includes('SUPER_ADMIN') || user?.permissions?.includes('sales.create')
  );

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res: any = await apiClient.get(`/medicines/search/pos?q=${encodeURIComponent(query)}`);
        setResults(res || []);
      } catch (err) {
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const handleAddToCartAndGo = (med: any) => {
    if (!canCreateSale) {
      toast.error('Permission denied: sales.create required to dispense items.');
      return;
    }
    const now = new Date();
    const validBatches = (med.batches || [])
      .filter(
        (b: any) =>
          (b.status === 'ACTIVE' || b.status === 'NEAR_EXPIRY') &&
          Number(b.quantityOnHand) > 0 &&
          new Date(b.expiryDate) > now
      )
      .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

    if (validBatches.length === 0) {
      toast.warning(`No active stock batches found for ${med.brandName}`, 'Stock Unavailable');
      return;
    }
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
    onClose();
    navigate('/pos');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[75vh]">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search medicine catalog, brand name, generic or barcode... (Esc to exit)"
            className="w-full bg-transparent text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none text-base font-medium"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md">
            ESC
          </kbd>
        </div>

        {/* Results Container */}
        <div className="flex-1 overflow-y-auto p-3 divide-y divide-slate-100 dark:divide-slate-800">
          {isLoading && (
            <div className="p-8 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></span>
              <span>Searching pharmacy formulary...</span>
            </div>
          )}

          {!isLoading && query.length >= 2 && results.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-sm">
              <Pill className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p>No medicines found matching "{query}"</p>
            </div>
          )}

          {!isLoading && query.length < 2 && (
            <div className="p-8 text-center text-xs text-slate-400">
              Type at least 2 characters to search across medicines, brands, and active batches.
            </div>
          )}

          {!isLoading &&
            results.map((med: any) => {
              const activeBatches = med.batches || [];
              const totalStock = activeBatches.reduce(
                (sum: number, b: any) => sum + Number(b.quantityOnHand || 0),
                0
              );
              const earliestBatch = activeBatches[0];

              return (
                <div
                  key={med.id}
                  className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl transition-colors flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {med.brandName}
                        </span>
                        <span className="text-xs text-slate-400">({med.name})</span>
                        {med.prescriptionRequired && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded">
                            Rx
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Strength: <span className="font-medium">{med.strength}</span> • Form: {med.dosageForm} • Base: {med.baseUnit}
                      </p>
                      {earliestBatch ? (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Batch: <span className="font-mono text-slate-700 dark:text-slate-300">{earliestBatch.batchNumber}</span> • Exp: {formatDate(earliestBatch.expiryDate)} • Stock: <span className="font-bold text-emerald-600">{totalStock}</span> units
                        </p>
                      ) : (
                        <p className="text-[11px] text-rose-500 mt-0.5 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> No active stock available
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right flex items-center gap-3">
                    {earliestBatch && (
                      <div className="text-right">
                        <span className="text-xs text-slate-400">Price</span>
                        <p className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {formatLKR(earliestBatch.sellingPrice)}
                        </p>
                      </div>
                    )}
                    {canCreateSale && (
                      <button
                        onClick={() => handleAddToCartAndGo(med)}
                        disabled={!earliestBatch || totalStock <= 0}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                      >
                        <span>Dispense</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

