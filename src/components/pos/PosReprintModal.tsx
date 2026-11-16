import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { formatDateTime } from '../../utils/date';
import { Search, Printer, FileText, CheckCircle } from 'lucide-react';
import { Badge } from '../common/Badge';

interface PosReprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectInvoiceToPrint: (invoice: any) => void;
}

export const PosReprintModal: React.FC<PosReprintModalProps> = ({
  isOpen,
  onClose,
  onSelectInvoiceToPrint
}) => {
  const [search, setSearch] = useState('');

  const { data: invoicesData, isLoading, refetch } = useQuery({
    queryKey: ['pos-reprint-invoices', search],
    queryFn: async () => {
      const url = search ? `/sales/invoices?search=${encodeURIComponent(search)}` : '/sales/invoices?limit=20';
      return await apiClient.get(url);
    },
    enabled: isOpen
  });

  const invoices = invoicesData?.items || invoicesData || [];

  const handleReprintClick = async (invoice: any) => {
    try {
      await apiClient.post(`/sales/invoices/${invoice.id}/reprint`, {});
      refetch();
    } catch {
      // non-blocking
    }
    onSelectInvoiceToPrint(invoice);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Reprint Previous Invoice / Receipt" maxWidth="lg">
      <div className="space-y-4 text-xs">
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by invoice # (e.g. INV-2026...), customer name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            autoFocus
          />
        </div>

        {/* Invoices List */}
        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {isLoading ? (
            <p className="text-center py-6 text-slate-400">Loading recent invoices...</p>
          ) : invoices.length === 0 ? (
            <p className="text-center py-6 text-slate-400">No matching sales invoices found.</p>
          ) : (
            invoices.map((inv: any) => (
              <div
                key={inv.id}
                className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {inv.invoiceNumber}
                    </span>
                    <Badge variant={inv.status === 'COMPLETED' ? 'success' : 'danger'}>
                      {inv.status}
                    </Badge>
                    {inv.reprintCount > 0 && (
                      <span className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.2 rounded font-semibold">
                        Reprint #{inv.reprintCount}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    {formatDateTime(inv.createdAt)} • Customer: <strong>{inv.customer?.name || 'Walk-in'}</strong>
                  </p>
                </div>

                <div className="text-right flex items-center gap-3">
                  <span className="font-mono font-extrabold text-slate-900 dark:text-white text-sm">
                    {formatLKR(inv.grandTotal)}
                  </span>
                  <Button size="sm" onClick={() => handleReprintClick(inv)} className="gap-1.5 text-xs">
                    <Printer className="w-3.5 h-3.5" />
                    <span>Reprint</span>
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};

