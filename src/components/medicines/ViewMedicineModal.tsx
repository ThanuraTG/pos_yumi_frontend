import React from 'react';
import {
  Pill,
  Barcode,
  Layers,
  ShieldCheck,
  Truck,
  Edit2,
  CheckCircle2,
  XCircle,
  Thermometer,
  Boxes,
  Factory,
  FileText,
  AlertCircle,
  AlertTriangle,
  Info
} from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface ViewMedicineModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicine: any;
  onEdit: (med: any) => void;
  onToggleActive: (med: any) => void;
  onViewBatches?: (med: any) => void;
}

export const ViewMedicineModal: React.FC<ViewMedicineModalProps> = ({
  isOpen,
  onClose,
  medicine,
  onEdit,
  onToggleActive,
  onViewBatches
}) => {
  if (!medicine) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Medicine Master Profile: ${medicine.brandName} (${medicine.strength})`}
      maxWidth="4xl"
    >
      <div className="space-y-5 text-xs">
        {/* Header Profile Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3.5">
            {medicine.imageUrl ? (
              <div className="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex-shrink-0 shadow-xs">
                <img src={medicine.imageUrl} alt={medicine.brandName} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                <Pill className="w-6 h-6" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{medicine.brandName}</h3>
                <Badge variant={medicine.isActive ? 'success' : 'neutral'}>
                  {medicine.isActive ? 'Active in POS' : 'Inactive'}
                </Badge>
                {medicine.prescriptionRequired ? (
                  <Badge variant="warning">Prescription Required (Rx)</Badge>
                ) : (
                  <Badge variant="neutral">Over-the-Counter (OTC)</Badge>
                )}
                {medicine.isNarcotic && <Badge variant="danger">Schedule II Narcotic</Badge>}
              </div>
              <p className="text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                {medicine.name} • {medicine.strength} • {medicine.dosageForm}
              </p>
              <div className="flex items-center gap-3 mt-1.5 text-slate-500 text-[11px] font-mono">
                <span>SKU: {medicine.skuCode}</span>
                {medicine.barcode && <span>Barcode: {medicine.barcode}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onEdit(medicine);
              }}
              className="gap-1.5"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Master</span>
            </Button>
            <Button
              variant={medicine.isActive ? 'danger' : 'primary'}
              size="sm"
              onClick={() => onToggleActive(medicine)}
            >
              {medicine.isActive ? 'Deactivate' : 'Activate in POS'}
            </Button>
          </div>
        </div>

        {/* 4 Invariant Pharmaceutical Highlight Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Form &amp; Strength</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {medicine.strength}
            </p>
            <span className="text-[10px] text-emerald-600 font-semibold">{medicine.dosageForm}</span>
          </div>

          <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Therapeutic Class</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {medicine.category?.name || '-'}
            </p>
            <span className="text-[10px] text-slate-500 truncate block">{medicine.subCategory || 'General'}</span>
          </div>

          <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Packaging Unit</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {medicine.baseUnit}
            </p>
            <span className="text-[10px] text-slate-500 truncate block">{medicine.packSize || 'Standard Pack'}</span>
          </div>

          <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Storage &amp; Climate</span>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">
              {medicine.storageCondition || 'Room Temp'}
            </p>
            <span className="text-[10px] text-slate-500">Route: {medicine.route || 'Oral'}</span>
          </div>
        </div>

        {/* Detailed Grid: Specifications & Logistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Specifications Box */}
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Pill className="w-3.5 h-3.5 text-emerald-600" />
              <span>Pharmaceutical Specifications</span>
            </h4>
            <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-400 pt-1">
              <div><span className="text-slate-400">Category:</span> <strong className="text-slate-900 dark:text-white">{medicine.category?.name || '-'}</strong></div>
              <div><span className="text-slate-400">Sub-Category:</span> <strong className="text-slate-900 dark:text-white">{medicine.subCategoryRef?.name || medicine.subCategory || '-'}</strong></div>
              <div><span className="text-slate-400">Dosage Form:</span> <strong className="text-slate-900 dark:text-white">{medicine.dosageFormRef?.name || medicine.dosageForm}</strong></div>
              <div><span className="text-slate-400">Route:</span> <strong className="text-slate-900 dark:text-white">{medicine.route || 'Oral'}</strong></div>
              <div><span className="text-slate-400">Strength:</span> <strong className="text-slate-900 dark:text-white">{medicine.strength}</strong></div>
              <div><span className="text-slate-400">Barcode:</span> <strong className="text-slate-900 dark:text-white font-mono">{medicine.barcode || '-'}</strong></div>
              <div className="col-span-2"><span className="text-slate-400">Storage Directions:</span> <strong className="text-slate-900 dark:text-white">{medicine.storageCondition || 'Normal room temperature'}</strong></div>
              {medicine.composition && (
                <div className="col-span-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 block mb-0.5">Active Formulation / Ingredients:</span>
                  <p className="text-slate-800 dark:text-slate-200 font-medium">{medicine.composition}</p>
                </div>
              )}
            </div>
          </div>

          {/* Manufacturer & Logistics Packaging */}
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Factory className="w-3.5 h-3.5 text-emerald-600" />
              <span>Manufacturer &amp; Packaging Conversion</span>
            </h4>
            <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-400 pt-1">
              <div><span className="text-slate-400">Manufacturer:</span> <strong className="text-slate-900 dark:text-white">{medicine.manufacturer?.name || '-'}</strong></div>
              <div><span className="text-slate-400">Primary Supplier:</span> <strong className="text-slate-900 dark:text-white">{medicine.supplier?.name || '-'}</strong></div>
              <div><span className="text-slate-400">Base Dispensing Unit:</span> <strong className="text-slate-900 dark:text-white">{medicine.baseUnit}</strong></div>
              <div><span className="text-slate-400">Pack Presentation:</span> <strong className="text-slate-900 dark:text-white">{medicine.packSize || '-'}</strong></div>
              <div><span className="text-slate-400">Purchase Package:</span> <strong className="text-slate-900 dark:text-white">{medicine.purchaseUnit || medicine.packaging?.[0]?.purchaseUnitName || medicine.packaging?.[0]?.purchaseUnit || 'Box'}</strong></div>
              <div><span className="text-slate-400">Dispensing Unit:</span> <strong className="text-slate-900 dark:text-white">{medicine.packaging?.[0]?.sellingUnitName || medicine.packaging?.[0]?.sellingUnit || medicine.baseUnit}</strong></div>
              {medicine.packaging?.[0] && (
                <div className="col-span-2 p-2.5 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-emerald-800 dark:text-emerald-300 font-mono text-[11px]">
                  Packaging Conversion: 1 {medicine.packaging[0].purchaseUnitName || medicine.packaging[0].purchaseUnit || 'Box'} = {typeof medicine.packaging[0].conversionFactor === 'object' ? String(medicine.packaging[0].conversionFactor?.toNumber?.() ?? medicine.packaging[0].conversionFactor?.d?.[0] ?? 1) : medicine.packaging[0].conversionFactor} {medicine.packaging[0].sellingUnitName || medicine.packaging[0].sellingUnit || medicine.baseUnit}s
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clinical Indications & Side Effects */}
        {(medicine.description || medicine.notes) && (
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>Clinical Precautions &amp; Side Effects Information</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-600 dark:text-slate-400">
              {medicine.description && (
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-0.5">Indications:</span>
                  <p className="text-[11px] leading-relaxed">{medicine.description}</p>
                </div>
              )}
              {medicine.notes && (
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-0.5">Warnings &amp; Side Effects:</span>
                  <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-400">{medicine.notes}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Batches & Stock Segregation Callout Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl">
          <div className="flex items-center gap-2.5">
            <Boxes className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs">
                Batch-Specific Pricing &amp; Inventory Stock
              </h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Purchase costs, retail selling prices, expiry dates, and real-time inventory balances are managed per lot batch under Batches &amp; Stock.
              </p>
            </div>
          </div>

          {onViewBatches && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onViewBatches(medicine);
              }}
              className="gap-1.5 shrink-0 bg-white dark:bg-slate-900"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>View Batches &amp; Stock</span>
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
