import React, { useState } from 'react';
import { formatLKR } from '../../utils/currency';
import { formatDate, formatLocalDate } from '../../utils/date';
import { Button } from '../common/Button';
import { ENV } from '../../config/env';
import {
  Download,
  Printer,
  Search,
  Filter,
  TrendingUp,
  FileSpreadsheet,
  PieChart,
  ShieldAlert
} from 'lucide-react';

interface BatchStockReportProps {
  batches: any[];
}

export const BatchStockReport: React.FC<BatchStockReportProps> = ({ batches }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const now = new Date();

  // Metrics
  let totalUnits = 0;
  let totalCostVal = 0;
  let totalRetailVal = 0;
  let nearExpiryCount = 0;
  let expiredCount = 0;
  let quarantinedCount = 0;

  batches.forEach((b) => {
    const qty = Number(b.quantityOnHand || 0);
    const cost = Number(b.costPrice || 0);
    const retail = Number(b.sellingPrice || 0);

    totalUnits += qty;
    totalCostVal += qty * cost;
    totalRetailVal += qty * retail;

    const exp = new Date(b.expiryDate);
    const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 3600 * 24));
    if (diffDays <= 0) expiredCount++;
    else if (diffDays <= 60) nearExpiryCount++;
    if (b.status === 'QUARANTINED') quarantinedCount++;
  });

  const potentialGrossMargin = totalRetailVal - totalCostVal;
  const marginPercentage = totalCostVal > 0 ? ((potentialGrossMargin / totalCostVal) * 100).toFixed(1) : '0';

  // Filtered rows
  const filtered = batches.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      b.batchNumber?.toLowerCase().includes(q) ||
      b.medicine?.name?.toLowerCase().includes(q) ||
      b.medicine?.brandName?.toLowerCase().includes(q) ||
      b.rackLocation?.toLowerCase().includes(q)
    );
  });

  const handleExportCSV = () => {
    const headers = [
      'Medicine Name',
      'Brand Name',
      'SKU',
      'Dosage Form',
      'Batch Number',
      'Mfg Date',
      'Expiry Date',
      'Rack Location',
      'Quantity On Hand',
      `Cost Price (${ENV.DEFAULT_CURRENCY})`,
      `Retail Price (${ENV.DEFAULT_CURRENCY})`,
      `Wholesale Price (${ENV.DEFAULT_CURRENCY})`,
      `Total Cost Valuation (${ENV.DEFAULT_CURRENCY})`,
      `Total Retail Valuation (${ENV.DEFAULT_CURRENCY})`,
      'Status'
    ];

    const rows = filtered.map((b) => {
      const qty = Number(b.quantityOnHand || 0);
      const cost = Number(b.costPrice || 0);
      const retail = Number(b.sellingPrice || 0);
      const wholesale = b.medicine?.wholesalePrice ? Number(b.medicine.wholesalePrice) : '';

      return [
        `"${b.medicine?.name || ''}"`,
        `"${b.medicine?.brandName || ''}"`,
        `"${b.medicine?.skuCode || ''}"`,
        `"${b.medicine?.dosageForm || ''}"`,
        `"${b.batchNumber || ''}"`,
        `"${b.mfgDate ? formatDate(b.mfgDate) : ''}"`,
        `"${formatDate(b.expiryDate)}"`,
        `"${b.rackLocation || 'Unassigned'}"`,
        qty,
        cost.toFixed(2),
        retail.toFixed(2),
        wholesale ? wholesale.toFixed(2) : '',
        (qty * cost).toFixed(2),
        (qty * retail).toFixed(2),
        `"${b.status}"`
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Batch_Stock_Report_${formatLocalDate(new Date())}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Total Valuation at Cost</p>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{formatLKR(totalCostVal)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Purchasing capital deployed</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Total Valuation at Retail</p>
          <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">{formatLKR(totalRetailVal)}</p>
          <p className="text-[11px] text-emerald-500 mt-0.5">Expected cash realization</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Potential Gross Margin</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-2xl font-bold font-mono text-teal-600">{formatLKR(potentialGrossMargin)}</p>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
              +{marginPercentage}%
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Unrealized retail profit</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Stock Health Risk</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-bold text-rose-600">🛑 {expiredCount} Expired</span>
            <span className="text-slate-300">|</span>
            <span className="text-xs font-bold text-amber-600">⚠️ {nearExpiryCount} Near Exp</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">{quarantinedCount} quarantined batches</p>
        </div>
      </div>

      {/* Action and Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search batch report..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Stock Only</option>
            <option value="QUARANTINED">Quarantined Lots</option>
            <option value="EXPIRED">Expired Batches</option>
          </select>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <Button variant="secondary" onClick={() => window.print()} className="gap-2 text-xs">
            <Printer className="w-3.5 h-3.5" />
            <span>Print Valuation Sheet</span>
          </Button>
          <Button onClick={handleExportCSV} className="gap-2 text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV Report</span>
          </Button>
        </div>
      </div>

      {/* Batch Valuation Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Medicine & Formulation</th>
                <th className="px-6 py-3.5">Batch #</th>
                <th className="px-6 py-3.5">Expiry</th>
                <th className="px-6 py-3.5 text-right">Qty</th>
                <th className="px-6 py-3.5 text-right">Cost ({ENV.DEFAULT_CURRENCY})</th>
                <th className="px-6 py-3.5 text-right">Retail ({ENV.DEFAULT_CURRENCY})</th>
                <th className="px-6 py-3.5 text-right">Wholesale ({ENV.DEFAULT_CURRENCY})</th>
                <th className="px-6 py-3.5 text-right">Total Cost</th>
                <th className="px-6 py-3.5 text-right">Total Retail</th>
                <th className="px-6 py-3.5 text-right">Est. Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-10 text-center text-slate-400">
                    No matching batch valuation records found.
                  </td>
                </tr>
              ) : (
                filtered.map((b: any) => {
                  const qty = Number(b.quantityOnHand || 0);
                  const cost = Number(b.costPrice || 0);
                  const retail = Number(b.sellingPrice || 0);
                  const wholesale = b.medicine?.wholesalePrice ? Number(b.medicine.wholesalePrice) : null;
                  const rowCostVal = qty * cost;
                  const rowRetailVal = qty * retail;
                  const rowProfit = rowRetailVal - rowCostVal;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {b.medicine?.brandName || b.medicine?.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {b.medicine?.strength} • {b.rackLocation || 'Unassigned'}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {b.batchNumber}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">
                        {formatDate(b.expiryDate)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {qty.toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-slate-600 dark:text-slate-400">
                        {formatLKR(cost)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-emerald-600">
                        {formatLKR(retail)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-slate-500">
                        {wholesale ? formatLKR(wholesale) : '-'}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {formatLKR(rowCostVal)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-extrabold text-slate-900 dark:text-white">
                        {formatLKR(rowRetailVal)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-teal-600">
                        +{formatLKR(rowProfit)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot className="bg-slate-100 dark:bg-slate-800/70 font-bold border-t border-slate-200 dark:border-slate-700 text-xs">
                <tr>
                  <td colSpan={3} className="px-6 py-3 text-slate-700 dark:text-slate-300 uppercase">
                    Page Filtered Totals
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-extrabold text-slate-900 dark:text-white">
                    {filtered.reduce((acc, b) => acc + Number(b.quantityOnHand || 0), 0).toLocaleString()}
                  </td>
                  <td colSpan={3}></td>
                  <td className="px-6 py-3 text-right font-mono text-slate-900 dark:text-white">
                    {formatLKR(filtered.reduce((acc, b) => acc + Number(b.quantityOnHand || 0) * Number(b.costPrice || 0), 0))}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-emerald-600">
                    {formatLKR(filtered.reduce((acc, b) => acc + Number(b.quantityOnHand || 0) * Number(b.sellingPrice || 0), 0))}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-teal-600">
                    +{formatLKR(
                      filtered.reduce(
                        (acc, b) =>
                          acc +
                          Number(b.quantityOnHand || 0) * Number(b.sellingPrice || 0) -
                          Number(b.quantityOnHand || 0) * Number(b.costPrice || 0),
                        0
                      )
                    )}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

