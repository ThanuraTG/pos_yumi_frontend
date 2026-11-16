import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { offlineStorage, OfflineSaleRecord } from '../../services/offline/offlineStorage';
import { useOfflineSync } from '../../services/offline/offlineSync.service';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Receipt,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';

interface OfflineSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OfflineSyncModal: React.FC<OfflineSyncModalProps> = ({ isOpen, onClose }) => {
  const { isOnline, pendingCount, isSyncing, syncNow, lastSyncTime } = useOfflineSync();
  const [offlineSales, setOfflineSales] = useState<OfflineSaleRecord[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'SYNCED'>('ALL');
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const loadOfflineSales = async () => {
    try {
      const records = await offlineStorage.getAllOfflineSales();
      setOfflineSales(records);
    } catch (err) {
      console.error('Failed to load offline sales', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadOfflineSales();
    }
  }, [isOpen, pendingCount, isSyncing]);

  const handleManualSync = async () => {
    setSyncFeedback(null);
    try {
      const result = await syncNow();
      await loadOfflineSales();
      setSyncFeedback(
        `Sync completed: ${result.synced} invoice(s) synced successfully${
          result.failed > 0 ? `, ${result.failed} failed` : ''
        }.`
      );
    } catch (err: any) {
      setSyncFeedback(`Sync failed: ${err.message || 'Network unreachable'}`);
    }
  };

  const filteredSales = offlineSales.filter((s) => {
    if (filter === 'PENDING') return s.syncStatus === 'PENDING' || s.syncStatus === 'FAILED';
    if (filter === 'SYNCED') return s.syncStatus === 'SYNCED';
    return true;
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Offline POS & Sync Manager" maxWidth="3xl">
      <div className="space-y-4">
        {/* Status Header Banner */}
        <div
          className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
            isOnline
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`p-3 rounded-xl ${
                isOnline
                  ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 animate-pulse'
              }`}
            >
              {isOnline ? <Wifi className="w-6 h-6" /> : <WifiOff className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">
                  {isOnline ? 'Online (Connected to Server)' : 'Offline Billing Mode (No Internet)'}
                </span>
                <span
                  className={`px-2 py-0.5 text-xs font-extrabold rounded-full ${
                    isOnline
                      ? 'bg-emerald-200 text-emerald-800'
                      : 'bg-amber-200 text-amber-900'
                  }`}
                >
                  {isOnline ? 'Active' : 'Offline'}
                </span>
              </div>
              <p className="text-xs opacity-80 mt-0.5">
                {isOnline
                  ? 'All sales sync directly to the central admin database. Offline queue auto-dispatches.'
                  : 'You can continue billing without internet. Sales are securely stored on this computer and will sync automatically when connection restores.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={!isOnline || isSyncing || pendingCount === 0}
              onClick={handleManualSync}
              className="flex items-center gap-2 font-bold"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : `Sync All (${pendingCount} Pending)`}</span>
            </Button>
          </div>
        </div>

        {/* Sync Feedback Alert */}
        {syncFeedback && (
          <div className="p-3 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 rounded-lg text-xs font-semibold flex items-center justify-between">
            <span>{syncFeedback}</span>
            <button
              onClick={() => setSyncFeedback(null)}
              className="text-sky-600 hover:text-sky-800 text-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Filters and Counters */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                filter === 'ALL'
                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Offline Records ({offlineSales.length})
            </button>
            <button
              onClick={() => setFilter('PENDING')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                filter === 'PENDING'
                  ? 'bg-amber-600 text-white'
                  : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pending Sync ({pendingCount})</span>
            </button>
            <button
              onClick={() => setFilter('SYNCED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                filter === 'SYNCED'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Synced to Server ({offlineSales.filter((s) => s.syncStatus === 'SYNCED').length})</span>
            </button>
          </div>

          {lastSyncTime && (
            <span className="text-[11px] text-slate-400">
              Last synced: {formatDate(lastSyncTime.toISOString())} {lastSyncTime.toLocaleTimeString()}
            </span>
          )}
        </div>

        {/* List of Offline Sales */}
        <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
          {filteredSales.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              <Receipt className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
              <p className="font-semibold">No offline sales records found in this view.</p>
              <p className="text-xs text-slate-400 mt-1">
                Any sales completed without an internet connection will appear here.
              </p>
            </div>
          ) : (
            filteredSales.map((sale) => (
              <div
                key={sale.idempotencyKey}
                className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {sale.invoiceNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                        sale.syncStatus === 'SYNCED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : sale.syncStatus === 'FAILED'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 animate-pulse'
                      }`}
                    >
                      {sale.syncStatus === 'SYNCED'
                        ? 'Synced'
                        : sale.syncStatus === 'FAILED'
                        ? 'Sync Error'
                        : 'Pending Sync'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(sale.offlineCreatedAt).toLocaleDateString()} at{' '}
                      {new Date(sale.offlineCreatedAt).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-500 text-[11px]">
                    <span>Customer: {sale.customerName}</span>
                    <span>•</span>
                    <span>{sale.items.length} item(s)</span>
                    <span>•</span>
                    <span>Tender: {sale.payments.map((p) => p.method).join(', ')}</span>
                    {sale.syncedAt && (
                      <>
                        <span>•</span>
                        <span className="text-emerald-600 font-medium">
                          Synced at {new Date(sale.syncedAt).toLocaleTimeString()}
                        </span>
                      </>
                    )}
                  </div>

                  {sale.syncError && (
                    <p className="text-[11px] text-rose-500 font-medium">
                      Error: {sale.syncError}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-slate-100">
                    {formatLKR(sale.grandTotal)}
                  </span>
                  <div className="text-[10px] text-slate-400">
                    Paid: {formatLKR(sale.amountPaid)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Security & Integrity Note */}
        <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-700 dark:text-slate-300">
              Offline Protection Active:
            </span>{' '}
            All offline sales are stored in browser local encrypted IndexedDB with idempotency keys.
            Stock deductions are accounted for locally, and receipts are numbered sequentially. When
            reconnected, the system verifies and merges transactions into central admin reports.
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
