import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layers, ArrowUpRight, ArrowDownLeft, RotateCcw, ShieldCheck } from 'lucide-react';
import { apiClient } from '../../services/api.client';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface MedicineStockHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicine: any;
}

export const MedicineStockHistoryModal: React.FC<MedicineStockHistoryModalProps> = ({
  isOpen,
  onClose,
  medicine
}) => {
  const { data: movements = [], isLoading } = useQuery({
    queryKey: ['medicine-stock-history', medicine?.id],
    queryFn: async () => {
      if (!medicine?.id) return [];
      return (await apiClient.get(`/medicines/${medicine.id}/stock-history`)) || [];
    },
    enabled: isOpen && !!medicine?.id
  });

  if (!medicine) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Immutable Stock Movement Ledger: ${medicine.brandName}`}
      maxWidth="4xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
          <div>
            <span className="font-bold text-slate-900 dark:text-white">{medicine.brandName}</span>
            <p className="text-slate-500 font-mono text-[11px]">SKU: {medicine.skuCode} • Base Unit: {medicine.baseUnit}</p>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Ledger Entries</span>
            <p className="text-sm font-bold font-mono text-emerald-600">{movements.length} Records</p>
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2.5">Date &amp; Time</th>
                  <th className="px-4 py-2.5">Movement Type</th>
                  <th className="px-4 py-2.5">Batch #</th>
                  <th className="px-4 py-2.5 text-right">Delta</th>
                  <th className="px-4 py-2.5 text-right">Balance After</th>
                  <th className="px-4 py-2.5">Staff User</th>
                  <th className="px-4 py-2.5">Reference / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading stock audit movements...</td>
                  </tr>
                ) : movements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">No stock movements recorded yet.</td>
                  </tr>
                ) : (
                  movements.map((m: any) => {
                    const delta = Number(m.quantityDelta);
                    const isPositive = delta > 0;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono text-slate-500 text-[11px]">
                          {new Date(m.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            {m.movementType === 'PURCHASE' ? (
                              <Badge variant="success">IN: Procurement / Initial</Badge>
                            ) : m.movementType === 'SALE' ? (
                              <Badge variant="neutral">OUT: POS Sale</Badge>
                            ) : m.movementType === 'SALE_RETURN' ? (
                              <Badge variant="info">IN: Sale Return</Badge>
                            ) : (
                              <Badge variant="warning">{m.movementType}</Badge>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                          {m.batch?.batchNumber || '-'}
                        </td>
                        <td className={`px-4 py-2.5 text-right font-mono font-bold ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {isPositive ? `+${delta}` : delta}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {Number(m.balanceAfter)}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                          {m.user?.fullName || m.user?.username || 'System'}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 text-[11px] truncate max-w-xs">
                          {m.note || m.referenceType}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
};

