import { AlertCircle, Barcode, Layers, LayoutGrid, LayoutList, Plus, Search } from 'lucide-react';
import React, { useState } from 'react';
import { useCartStore } from '../../stores/useCartStore';
import { toast } from '../../stores/useToastStore';
import { Medicine } from '../../types';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { playScanBeep } from '../../utils/sound';
import { Badge } from '../common/Badge';
import { BatchSelectionModal } from './BatchSelectionModal';

interface PosCatalogGridProps {
  medicines: Medicine[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onBarcodeScan?: (barcode: string) => void;
  isLoading: boolean;
}

export const PosCatalogGrid: React.FC<PosCatalogGridProps> = ({
  medicines,
  searchQuery,
  onSearchChange,
  onBarcodeScan,
  isLoading
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'row' | 'grid'>('row');
  const [batchModalMedicine, setBatchModalMedicine] = useState<any>(null);
  const addItem = useCartStore((state) => state.addItem);

  const categories = [
    'ALL',
    'TABLET',
    'CAPSULE',
    'BOTTLE',
    'SYRUP',
    'TUBE',
    'DROP',
    'STRIP',
    'PACK',
    'SACHET',
    'SYRINGE',
    'AMPOULE'
  ];

  const now = new Date();

  const handleMedicineClick = (med: Medicine) => {
    const validBatches = (med.batches || [])
      .filter(
        (b: any) =>
          (b.status === 'ACTIVE' || b.status === 'NEAR_EXPIRY') &&
          Number(b.quantityOnHand) > 0 &&
          new Date(b.expiryDate) > now
      )
      .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

    if (validBatches.length === 0) {
      toast.warning(`No active stock batches available for ${med.brandName}`, 'Stock Unavailable');
      return;
    }

    // Earliest FEFO batch with remaining capacity in cart is preferred
    const cartItems = useCartStore.getState().items;
    const candidateBatch =
      validBatches.find((b: any) => {
        const usedInCart = cartItems
          .filter((ci) => ci.batchId === b.id)
          .reduce((sum, ci) => sum + ci.quantity * (ci.baseUnitFactor || 1), 0);
        return usedInCart + 1 <= Number(b.quantityOnHand);
      }) || validBatches[0];

    const fefoBatch = candidateBatch;
    const usedInBatch = cartItems
      .filter((ci) => ci.batchId === fefoBatch.id)
      .reduce((sum, ci) => sum + ci.quantity * (ci.baseUnitFactor || 1), 0);
    if (usedInBatch + 1 > Number(fefoBatch.quantityOnHand)) {
      toast.warning(
        `Maximum available stock reached for ${med.brandName} (${Number(fefoBatch.quantityOnHand)} in batch ${fefoBatch.batchNumber}).`,
        'Stock Limit Reached'
      );
      return;
    }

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
    playScanBeep();
  };

  const filteredMedicines = medicines.filter((med: any) => {
    if (selectedCategory === 'ALL') return true;

    const cat = selectedCategory.toUpperCase();

    // 1. Gather all fields representing this medicine's units, dosage forms, packaging and naming
    const form = (med.dosageForm || '').toUpperCase();
    const dosageFormMasterName = (med.dosageFormRef?.name || '').toUpperCase();
    const baseUnit = (med.baseUnit || '').toUpperCase();
    const purchaseUnit = (med.purchaseUnit || '').toUpperCase();
    const packSize = (med.packSize || '').toUpperCase();
    const brandName = (med.brandName || '').toUpperCase();
    const name = (med.name || '').toUpperCase();
    const genericName = (med.generic?.name || '').toUpperCase();
    const fullName = `${brandName} ${name} ${genericName}`.trim();

    // Secondary sellable units & packaging conversion unit names
    const unitNames: string[] = (med.units || []).map((u: any) =>
      (typeof u === 'string' ? u : u?.unitName || u?.name || '').toUpperCase()
    );
    const packagingUnits: string[] = (med.packaging || []).flatMap((p: any) => [
      (p.sellingUnitName || '').toUpperCase(),
      (p.purchaseUnitName || '').toUpperCase(),
      (p.baseUnitName || '').toUpperCase(),
      (p.packSize || '').toUpperCase()
    ]);

    // Precise classification helpers:
    const isTablet =
      form.includes('TAB') ||
      dosageFormMasterName.includes('TAB') ||
      baseUnit.includes('TAB') ||
      fullName.includes('TABLET') ||
      fullName.includes(' TAB');

    const isCapsule =
      form.includes('CAP') ||
      dosageFormMasterName.includes('CAP') ||
      baseUnit.includes('CAP') ||
      fullName.includes('CAPSULE') ||
      fullName.includes(' CAP');

    const isLiquid =
      form.includes('SYR') ||
      form.includes('SUSP') ||
      dosageFormMasterName.includes('SYR') ||
      dosageFormMasterName.includes('SUSP') ||
      dosageFormMasterName.includes('LIQUID') ||
      dosageFormMasterName.includes('SOLUTION') ||
      fullName.includes('SYRUP') ||
      fullName.includes('SUSPENSION');

    const isCreamOrTube =
      form.includes('CREAM') ||
      form.includes('OINT') ||
      form.includes('GEL') ||
      dosageFormMasterName.includes('CREAM') ||
      dosageFormMasterName.includes('OINT') ||
      dosageFormMasterName.includes('GEL') ||
      baseUnit.includes('TUBE') ||
      fullName.includes('CREAM') ||
      fullName.includes('OINTMENT') ||
      fullName.includes('GEL') ||
      fullName.includes('TUBE');

    const isDrop =
      form.includes('DROP') ||
      dosageFormMasterName.includes('DROP') ||
      baseUnit.includes('DROP') ||
      fullName.includes('DROP');

    const isSachet =
      form.includes('SACHET') ||
      form.includes('POWDER') ||
      form.includes('GRANULE') ||
      dosageFormMasterName.includes('SACHET') ||
      baseUnit.includes('SACHET') ||
      fullName.includes('SACHET') ||
      fullName.includes('ORS');

    const isSyringe =
      form.includes('SYRINGE') ||
      form.includes('PREFILLED') ||
      dosageFormMasterName.includes('SYRINGE') ||
      dosageFormMasterName.includes('PREFILLED') ||
      baseUnit.includes('SYRINGE') ||
      fullName.includes('SYRINGE') ||
      fullName.includes('NEEDLE');

    const isAmpoule =
      form.includes('AMPOULE') ||
      form.includes('AMP') ||
      dosageFormMasterName.includes('AMPOULE') ||
      dosageFormMasterName.includes('AMP') ||
      baseUnit.includes('AMP') ||
      fullName.includes('AMP') ||
      fullName.includes('AMPOULE');

    switch (cat) {
      case 'TABLET':
        return isTablet;

      case 'CAPSULE':
        return isCapsule;

      case 'BOTTLE':
        // Liquid/bottled preparations, strictly excluding tablets and capsules
        return (
          !isTablet &&
          !isCapsule &&
          (baseUnit.includes('BOTTLE') ||
            baseUnit.includes('BTL') ||
            isLiquid ||
            isDrop ||
            packSize.includes('BOTTLE') ||
            packSize.includes('BTL') ||
            packSize.includes('ML') ||
            fullName.includes('BOTTLE'))
        );

      case 'SYRUP':
        return isLiquid && !isTablet && !isCapsule;

      case 'TUBE':
        return isCreamOrTube && !isTablet && !isCapsule;

      case 'DROP':
        return isDrop && !isTablet && !isCapsule;

      case 'STRIP':
        // Pure Strip units, strictly excluding individual tablets and capsules
        return (
          !isTablet &&
          !isCapsule &&
          (baseUnit === 'STRIP' ||
            baseUnit.includes('STRIP') ||
            fullName.includes('STRIP') ||
            unitNames.some((u) => u === 'STRIP'))
        );

      case 'PACK':
        // Pure PACKAGING / Retail Pack items, STRICTLY excluding tablets and capsules
        return (
          !isTablet &&
          !isCapsule &&
          !isLiquid &&
          !isCreamOrTube &&
          !isDrop &&
          !isAmpoule &&
          !isSyringe &&
          (baseUnit === 'PACK' ||
            baseUnit.includes('PACK') ||
            baseUnit === 'PACKAGING' ||
            baseUnit.includes('PACKAGE') ||
            baseUnit === 'KIT' ||
            dosageFormMasterName.includes('PACK') ||
            dosageFormMasterName.includes('KIT') ||
            dosageFormMasterName.includes('DRESSING') ||
            fullName.includes('PACK') ||
            fullName.includes('KIT') ||
            unitNames.some((u) => u === 'PACK' || u === 'PACKAGING') ||
            packagingUnits.some((p) => p === 'PACK' || p === 'PACKAGING'))
        );

      case 'SACHET':
        return isSachet && !isTablet && !isCapsule;

      case 'SYRINGE':
        return isSyringe && !isTablet && !isCapsule;

      case 'AMPOULE':
        return isAmpoule && !isTablet && !isCapsule;

      default:
        return (
          baseUnit.includes(cat) ||
          form.includes(cat) ||
          dosageFormMasterName.includes(cat) ||
          fullName.includes(cat)
        );
    }
  });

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
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const q = searchQuery.trim();
                if (q.length >= 2 && onBarcodeScan) {
                  e.preventDefault();
                  onBarcodeScan(q);
                }
              }
            }}
            placeholder="Scan barcode or type brand / generic name (F1)..."
            className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
            autoFocus
          />
        </div>

        {/* View Mode Switcher (Row / Grid) */}
        <div className="flex items-center bg-white dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode('row')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'row'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            title="Row (List) View"
          >
            <LayoutList className="w-4 h-4" />
            <span className="hidden sm:inline">Rows</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'grid'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            title="Grid (Box) View"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline">Grid</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold whitespace-nowrap">
          <Barcode className="w-4 h-4" />
          <span>Scanner Ready</span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1 scrollbar-thin">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              selectedCategory === cat
                ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Product Catalog List / Grid */}
      <div className="flex-1 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="flex items-center justify-center h-64 text-slate-400">
            Searching medicine inventory...
          </div>
        ) : filteredMedicines.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-2">
            <AlertCircle className="w-8 h-8 opacity-40" />
            <p className="text-sm">No matching active medicines found</p>
          </div>
        ) : viewMode === 'row' ? (
          /* ROW BY ROW VIEW */
          <div className="flex flex-col gap-2">
            {filteredMedicines.map((med) => {
              const activeBatches = (med.batches || [])
                .filter(
                  (b: any) =>
                    (b.status === 'ACTIVE' || b.status === 'NEAR_EXPIRY') &&
                    Number(b.quantityOnHand) > 0 &&
                    new Date(b.expiryDate) > now
                )
                .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

              const activeBatch = activeBatches[0];
              const totalStock = activeBatches.reduce((sum, b) => sum + Number(b.quantityOnHand), 0);

              return (
                <div
                  key={med.id}
                  onClick={() => handleMedicineClick(med)}
                  className="group bg-white dark:bg-slate-800/90 hover:bg-emerald-50/50 dark:hover:bg-slate-700/60 rounded-xl p-3 border border-slate-200 dark:border-slate-700/80 shadow-xs hover:shadow-md hover:border-emerald-500/70 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer"
                >
                  {/* Left: Brand name, Rx badge, dosage form, generic & strength */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                        {med.brandName}
                      </h4>
                      {med.prescriptionRequired && (
                        <Badge variant="warning" className="text-[10px] px-1.5 py-0 leading-tight">Rx</Badge>
                      )}
                      {med.dosageForm && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded font-medium uppercase">
                          {med.dosageForm}
                        </span>
                      )}
                      {med.baseUnit && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded font-semibold border border-emerald-200/60 dark:border-emerald-800/60">
                          {med.baseUnit}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {med.name} {med.strength ? `• ${med.strength}` : ''}
                    </p>
                  </div>

                  {/* Middle: Stock, FEFO Expiry & Price */}
                  <div className="flex items-center gap-4 sm:gap-6 text-xs shrink-0">
                    {/* Stock */}
                    <div className="min-w-[65px]">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block tracking-wider">Stock</span>
                      <span className={`font-semibold text-xs ${totalStock === 0 ? 'text-rose-500 font-bold' : totalStock <= 10 ? 'text-amber-600' : 'text-slate-700 dark:text-slate-200'}`}>
                        {totalStock === 0 ? 'Out of Stock' : totalStock}
                      </span>
                    </div>

                    {/* FEFO Expiry */}
                    <div className="min-w-[90px]">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block tracking-wider">FEFO Exp</span>
                      <span className="font-medium text-xs text-amber-600 dark:text-amber-400">
                        {formatDate(activeBatch?.expiryDate)}
                      </span>
                    </div>

                    {/* Price */}
                    <div className="min-w-[85px] text-right">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block tracking-wider">Price</span>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {formatLKR(activeBatch?.sellingPrice || 0)}
                      </span>
                    </div>
                  </div>

                  {/* Right: Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0 justify-end pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-700/50">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMedicineClick(med);
                      }}
                      disabled={totalStock === 0}
                      className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1.5"
                      title="Add earliest FEFO batch"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span> Auto FEFO</span>
                    </button>

                    {activeBatches.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBatchModalMedicine(med);
                        }}
                        className="py-1.5 px-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-all flex items-center gap-1"
                        title="Choose specific batch"
                      >
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        <span>Batches ({activeBatches.length})</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* GRID VIEW */
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredMedicines.map((med) => {
              const activeBatches = (med.batches || [])
                .filter(
                  (b: any) =>
                    (b.status === 'ACTIVE' || b.status === 'NEAR_EXPIRY') &&
                    Number(b.quantityOnHand) > 0 &&
                    new Date(b.expiryDate) > now
                )
                .sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

              const activeBatch = activeBatches[0];
              const totalStock = activeBatches.reduce((sum, b) => sum + Number(b.quantityOnHand), 0);

              return (
                <div
                  key={med.id}
                  className="group bg-white dark:bg-slate-800/90 rounded-xl p-3 border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-md hover:border-emerald-500 dark:hover:border-emerald-500 transition-all flex flex-col justify-between"
                >
                  <div onClick={() => totalStock > 0 && handleMedicineClick(med)} className={totalStock > 0 ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'}>
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-emerald-600 transition-colors">
                        {med.brandName}
                      </h4>
                      {med.prescriptionRequired && (
                        <Badge variant="warning" className="text-[10px] px-1 py-0">Rx</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">
                      {med.name} • {med.strength} {med.baseUnit ? `• ${med.baseUnit}` : ''}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center justify-between">
                      <div onClick={() => totalStock > 0 && handleMedicineClick(med)} className={totalStock > 0 ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'}>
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
                        disabled={totalStock === 0}
                        onClick={() => handleMedicineClick(med)}
                        className="flex-1 py-1 px-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white disabled:opacity-40 disabled:pointer-events-none rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1"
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
