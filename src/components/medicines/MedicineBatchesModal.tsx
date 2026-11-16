import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layers, AlertCircle, Calendar, MapPin } from 'lucide-react';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ENV } from '../../config/env';

interface MedicineBatchesModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicine: any;
}

export const MedicineBatchesModal: React.FC<MedicineBatchesModalProps> = ({
  isOpen,
  onClose,
  medicine
}) => {
  const { data: batches = [], isLoading } = useQuery({
    queryKey: ['medicine-batches', medicine?.id],
    queryFn: async () => {
      if (!medicine?.id) return [];
      return (await apiClient.get(`/medicines/${medicine.id}/batches`)) || [];
    },
    enabled: isOpen && !!medicine?.id
  });

  if (!medicine) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Batch Management: ${medicine.brandName} (${medicine.skuCode})`}
      maxWidth="4xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
          <div>
            <span className="font-bold text-slate-900 dark:text-white">{medicine.brandName}</span>
            <p className="text-slate-500 font-mono text-[11px]">{medicine.name} • {medicine.strength}</p>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Batches</span>
            <p className="text-sm font-bold font-mono text-emerald-600">{batches.length} Lots</p>
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2.5">Batch #</th>
                  <th className="px-4 py-2.5">Mfg Date</th>
                  <th className="px-4 py-2.5">Expiry Date</th>
                  <th className="px-4 py-2.5 text-right">Cost ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-4 py-2.5 text-right">Selling ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="px-4 py-2.5 text-right">Stock QOH</th>
                  <th className="px-4 py-2.5">Location</th>
                  <th className="px-4 py-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading batch details...</td>
                  </tr>
                ) : batches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">No batches registered for this medicine.</td>
                  </tr>
                ) : (
                  batches.map((b: any) => {
                    const now = new Date();
                    const exp = new Date(b.expiryDate);
                    const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

                    return (
                      <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                          {b.batchNumber}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500">
                          {b.mfgDate ? new Date(b.mfgDate).toLocaleDateString() : '-'}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <span className={diffDays <= 0 ? 'text-rose-600 font-bold' : diffDays <= 30 ? 'text-amber-600 font-bold' : 'text-slate-700 dark:text-slate-300'}>
                            {exp.toLocaleDateString()}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {diffDays <= 0 ? 'Expired' : `${diffDays} days left`}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-300">
                          {formatLKR(Number(b.costPrice))}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-600">
                          {formatLKR(Number(b.sellingPrice))}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {b.quantityOnHand}
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-[11px]">
                          {b.rackLocation || 'Dispensary Shelf'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {diffDays <= 0 || b.status === 'EXPIRED' ? (
                            <Badge variant="danger">Expired</Badge>
                          ) : diffDays <= 30 || b.status === 'NEAR_EXPIRY' ? (
                            <Badge variant="warning">Near Expiry</Badge>
                          ) : b.status === 'QUARANTINED' ? (
                            <Badge variant="neutral">Quarantined</Badge>
                          ) : (
                            <Badge variant="success">Active</Badge>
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

        <div className="flex justify-end pt-2">
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
};

