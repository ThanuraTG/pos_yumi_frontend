import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { toast } from '../../stores/useToastStore';
import { confirmModal } from '../../stores/useConfirmStore';
import {
  ClipboardCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';

interface PhysicalVerificationWorksheetProps {
  batches: any[];
  onAuditSubmitted: () => void;
}

export const PhysicalVerificationWorksheet: React.FC<PhysicalVerificationWorksheetProps> = ({
  batches,
  onAuditSubmitted
}) => {
  const [counts, setCounts] = useState<{ [batchId: string]: string }>({});
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Distinct locations
  const locations = Array.from(
    new Set(batches.map((b) => b.rackLocation || 'Unassigned').filter(Boolean))
  );

  const handleCountChange = (batchId: string, val: string) => {
    setCounts((prev) => ({ ...prev, [batchId]: val }));
  };

  const handlePopulateSystemCounts = () => {
    const newCounts: { [batchId: string]: string } = {};
    batches.forEach((b) => {
      newCounts[b.id.toString()] = b.quantityOnHand.toString();
    });
    setCounts(newCounts);
  };

  const handleResetCounts = () => {
    setCounts({});
  };

  // Filter batches
  const filtered = batches.filter((b) => {
    const loc = b.rackLocation || 'Unassigned';
    if (locationFilter !== 'ALL' && loc !== locationFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      b.batchNumber?.toLowerCase().includes(q) ||
      b.medicine?.name?.toLowerCase().includes(q) ||
      b.medicine?.brandName?.toLowerCase().includes(q)
    );
  });

  // Calculate items with variance
  const auditedItems = Object.entries(counts)
    .filter(([_, countVal]) => countVal !== '' && !isNaN(parseFloat(countVal)) && parseFloat(countVal) >= 0)
    .map(([batchId, countVal]) => {
      const b = batches.find((x) => x.id.toString() === batchId);
      const systemQty = Number(b?.quantityOnHand || 0);
      const physicalQty = Math.max(0, parseFloat(countVal));
      const variance = physicalQty - systemQty;
      const unitCost = Number(b?.costPrice || 0);
      const costVariance = variance * unitCost;
      return {
        batchId,
        batch: b,
        systemQuantity: systemQty,
        physicalQuantity: physicalQty,
        variance,
        costVariance
      };
    });

  const discrepancyItems = auditedItems.filter((i) => i.variance !== 0);
  const netFinancialImpact = auditedItems.reduce((acc, curr) => acc + curr.costVariance, 0);

  const handleSubmitAudit = async () => {
    if (discrepancyItems.length === 0) {
      toast.info('No discrepancies or variances found among counted items. Perfect stock match!');
      return;
    }

    const confirmed = await confirmModal({
      title: 'Submit Physical Stock Verification',
      message: `Submit physical stock verification with ${discrepancyItems.length} variances for manager approval?\nNet financial variance: ${formatLKR(netFinancialImpact)}.`,
      confirmText: 'Submit Verification',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (!confirmed) return;

    setIsSubmitting(true);
    try {
      await apiClient.post('/inventory/adjustments', {
        reason: 'PHYSICAL_COUNT_VARIANCE',
        notes: notes || `Periodic physical stock count audit (${discrepancyItems.length} variances detected)`,
        items: discrepancyItems.map((item) => ({
          batchId: item.batchId,
          physicalQuantity: item.physicalQuantity
        }))
      });

      toast.success('Physical Stock Verification audit submitted successfully for Manager Approval!');
      setCounts({});
      setNotes('');
      onAuditSubmitted();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit physical stock audit');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-slate-900 dark:to-slate-800 rounded-2xl border border-teal-200 dark:border-teal-900/50 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Physical Stock Verification & Audit Worksheet
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Conduct periodic physical shelf counts, identify surplus or shrinkage discrepancies, and reconcile batch inventory.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={handlePopulateSystemCounts} className="text-xs">
            Prefill System Quantities
          </Button>
          <Button variant="secondary" onClick={handleResetCounts} className="text-xs gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" />
            Clear Counts
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Batches in Scope</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{filtered.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Batches Counted</p>
          <p className="text-xl font-bold text-sky-600 mt-1">{auditedItems.length} / {filtered.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Variances Detected</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-xl font-bold text-rose-600">{discrepancyItems.length}</p>
            <span className="text-xs text-slate-400">items</span>
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Net Financial Impact</p>
          <p className={`text-xl font-bold mt-1 font-mono ${netFinancialImpact < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {formatLKR(netFinancialImpact)}
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search medicine or batch #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs text-slate-500 font-semibold whitespace-nowrap">Filter Shelf/Rack:</span>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
          >
            <option value="ALL">All Storage Locations</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Medicine & Formulation</th>
                <th className="px-6 py-3.5">Batch Number</th>
                <th className="px-6 py-3.5">Shelf / Location</th>
                <th className="px-6 py-3.5 text-right">System Qty</th>
                <th className="px-6 py-3.5 text-center w-40">Physical Counted Qty</th>
                <th className="px-6 py-3.5 text-right">Variance</th>
                <th className="px-6 py-3.5 text-right">Cost Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    No batches match the selected criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((b: any) => {
                  const batchId = b.id.toString();
                  const countVal = counts[batchId] ?? '';
                  const systemQty = Number(b.quantityOnHand || 0);
                  const isCounted = countVal !== '' && !isNaN(parseFloat(countVal));
                  const physicalQty = isCounted ? parseFloat(countVal) : null;
                  const variance = physicalQty !== null ? physicalQty - systemQty : null;
                  const costVariance = variance !== null ? variance * Number(b.costPrice || 0) : null;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {b.medicine?.brandName || b.medicine?.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {b.medicine?.strength} • {b.medicine?.dosageForm}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {b.batchNumber}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">
                        <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-medium text-[11px]">
                          {b.rackLocation || 'Unassigned'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {systemQty.toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex justify-center">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="Enter count"
                            value={countVal}
                            onChange={(e) => handleCountChange(batchId, e.target.value)}
                            className={`w-28 px-3 py-1.5 text-center font-mono font-bold text-xs rounded-xl border focus:outline-none focus:ring-2 ${
                              variance === null
                                ? 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                                : variance === 0
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-500 text-rose-700 dark:text-rose-300'
                            }`}
                          />
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold">
                        {variance === null ? (
                          <span className="text-slate-300 dark:text-slate-700">-</span>
                        ) : variance === 0 ? (
                          <span className="text-emerald-600 flex items-center justify-end gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 0 (Match)
                          </span>
                        ) : variance > 0 ? (
                          <span className="text-teal-600">+{variance} (Surplus)</span>
                        ) : (
                          <span className="text-rose-600">{variance} (Shortage)</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono">
                        {costVariance === null ? (
                          <span className="text-slate-300 dark:text-slate-700">-</span>
                        ) : (
                          <span className={costVariance < 0 ? 'text-rose-600 font-bold' : costVariance > 0 ? 'text-emerald-600 font-bold' : 'text-slate-500'}>
                            {formatLKR(costVariance)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submission Footer Bar */}
      {discrepancyItems.length > 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Ready to reconcile: {discrepancyItems.length} batch discrepancy items
              </p>
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                Submitting will create an official Stock Adjustment (Reason: PHYSICAL_COUNT_VARIANCE) pending manager approval.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <input
              type="text"
              placeholder="Audit notes (optional)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-xl text-xs w-full md:w-64"
            />
            <Button onClick={handleSubmitAudit} disabled={isSubmitting} className="whitespace-nowrap gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting...' : 'Submit Count for Approval'}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

