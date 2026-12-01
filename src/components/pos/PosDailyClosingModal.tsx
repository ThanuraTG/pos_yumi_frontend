import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { formatDateTime } from '../../utils/date';
import { useCashSessionStore } from '../../stores/useCashSessionStore';
import { toast } from '../../stores/useToastStore';
import { confirmModal } from '../../stores/useConfirmStore';
import { Lock, DollarSign, ArrowDownRight, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { ENV } from '../../config/env';

interface PosDailyClosingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSessionClosed?: () => void;
}

export const PosDailyClosingModal: React.FC<PosDailyClosingModalProps> = ({
  isOpen,
  onClose,
  onSessionClosed
}) => {
  const { activeSession, setActiveSession } = useCashSessionStore();

  const [activeTab, setActiveTab] = useState<'SUMMARY' | 'DROP' | 'CLOSE'>('SUMMARY');
  const [dropAmount, setDropAmount] = useState('');
  const [dropNotes, setDropNotes] = useState('');
  const [isSubmittingDrop, setIsSubmittingDrop] = useState(false);

  // Blind count denomination inputs
  const [denom5000, setDenom5000] = useState('0');
  const [denom1000, setDenom1000] = useState('0');
  const [denom500, setDenom500] = useState('0');
  const [denom100, setDenom100] = useState('0');
  const [denom50, setDenom50] = useState('0');
  const [denom20, setDenom20] = useState('0');
  const [denomCoins, setDenomCoins] = useState('0');
  const [countedTotal, setCountedTotal] = useState('0');
  const [closureNotes, setClosureNotes] = useState('');
  const [isClosing, setIsClosing] = useState(false);

  // Fetch live active session data
  const { data: sessionData, refetch: refetchSession } = useQuery({
    queryKey: ['pos-active-cash-session'],
    queryFn: async () => {
      return await apiClient.get('/cash-sessions/active');
    },
    enabled: isOpen
  });

  const session = sessionData || activeSession;

  const updateDenom = (field: string, val: string) => {
    let n5000 = field === '5000' ? parseInt(val) || 0 : parseInt(denom5000) || 0;
    let n1000 = field === '1000' ? parseInt(val) || 0 : parseInt(denom1000) || 0;
    let n500 = field === '500' ? parseInt(val) || 0 : parseInt(denom500) || 0;
    let n100 = field === '100' ? parseInt(val) || 0 : parseInt(denom100) || 0;
    let n50 = field === '50' ? parseInt(val) || 0 : parseInt(denom50) || 0;
    let n20 = field === '20' ? parseInt(val) || 0 : parseInt(denom20) || 0;
    let coins = field === 'coins' ? parseFloat(val) || 0 : parseFloat(denomCoins) || 0;

    if (field === '5000') setDenom5000(val);
    if (field === '1000') setDenom1000(val);
    if (field === '500') setDenom500(val);
    if (field === '100') setDenom100(val);
    if (field === '50') setDenom50(val);
    if (field === '20') setDenom20(val);
    if (field === 'coins') setDenomCoins(val);

    const total = n5000 * 5000 + n1000 * 1000 + n500 * 500 + n100 * 100 + n50 * 50 + n20 * 20 + coins;
    setCountedTotal(total.toString());
  };

  const handleRecordDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(dropAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.warning('Please enter a valid drop amount');
      return;
    }
    setIsSubmittingDrop(true);
    try {
      await apiClient.post('/cash-sessions/drop', {
        amount: amt,
        notes: dropNotes || 'Mid-day transfer to safe'
      });
      toast.success(`Mid-day cash drop of ${formatLKR(amt)} recorded.`);
      setDropAmount('');
      setDropNotes('');
      refetchSession();
      setActiveTab('SUMMARY');
    } catch (err: any) {
      toast.error(err.message || 'Failed to record cash drop');
    } finally {
      setIsSubmittingDrop(false);
    }
  };

  const handleCloseSession = async () => {
    const counted = parseFloat(countedTotal);
    if (isNaN(counted)) {
      toast.warning('Please enter denomination counts to compute counted physical cash.');
      return;
    }

    const confirmed = await confirmModal({
      title: 'Daily Register Closure',
      message: 'Confirm daily cash register closure?\nThis will lock current shift sales, calculate drawer cash variance, and generate the final Z-report.',
      confirmText: 'Yes, Close Register',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (!confirmed) return;

    setIsClosing(true);
    try {
      const result: any = await apiClient.post('/cash-sessions/close', {
        countedCash: counted,
        notes: closureNotes ? `Daily shift closure - ${closureNotes}` : 'Daily shift closure'
      });

      const expectedVal = Number(result.expectedAmount ?? result.expectedCash ?? 0);
      const countedVal = Number(result.closingAmount ?? result.actualCash ?? counted);
      const varianceVal = Number(result.variance ?? countedVal - expectedVal);

      toast.success(
        `Register Closed Successfully! Expected: ${formatLKR(expectedVal)} | Counted: ${formatLKR(
          countedVal
        )} | Variance: ${formatLKR(varianceVal)}`,
        'Register Closed',
        6000
      );

      setActiveSession(null);
      if (onSessionClosed) onSessionClosed();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to close register session');
    } finally {
      setIsClosing(false);
    }
  };

  if (!session) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Daily Cash Closing" maxWidth="sm">
        <div className="text-center py-6 space-y-3 text-xs text-slate-500">
          <p>No active cash drawer session is currently open.</p>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </Modal>
    );
  }

  const expectedCash = Number(
    session.currentDrawerCash ?? session.expectedAmount ?? session.expectedCash ?? session.currentCashInDrawer ?? session.openingFloat ?? 0
  );
  const countedNum = parseFloat(countedTotal) || 0;
  const variance = countedNum - expectedCash;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Daily Cash Closing & Register Management" maxWidth="md">
      <div className="space-y-4 text-xs">
        {/* Navigation tabs */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('SUMMARY')}
            className={`flex-1 py-1.5 rounded-lg transition-all ${
              activeTab === 'SUMMARY'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Shift Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DROP')}
            className={`flex-1 py-1.5 rounded-lg transition-all ${
              activeTab === 'DROP'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Cash Drop to Safe
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CLOSE')}
            className={`flex-1 py-1.5 rounded-lg transition-all ${
              activeTab === 'CLOSE'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Close Register (Z-Report)
          </button>
        </div>

        {/* 1. SHIFT SUMMARY TAB */}
        {activeTab === 'SUMMARY' && (
          <div className="space-y-3">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-2 border">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700">
                <span className="font-bold text-slate-900 dark:text-white">Active Cash Register Session</span>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold text-[10px]">
                  {session.status || 'OPEN'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div>Cashier: <strong>{session.user?.fullName || session.user?.username || 'Current User'}</strong></div>
                <div>Opened: <strong>{formatDateTime(session.openedAt || session.createdAt)}</strong></div>
                <div>Opening Float: <strong>{formatLKR(session.openingFloat)}</strong></div>
                <div>Cash Sales: <strong className="text-emerald-600">{formatLKR(session.totalCashSales || 0)}</strong></div>
                <div>Card Sales: <strong>{formatLKR(session.totalCardSales || 0)}</strong></div>
                <div>Drops / Expenses: <strong className="text-rose-500">-{formatLKR(session.totalExpenses ?? session.totalDrops ?? 0)}</strong></div>
              </div>
            </div>

            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800 flex justify-between items-center font-mono">
              <div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold uppercase">
                  Expected Cash In Drawer:
                </p>
                <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {formatLKR(expectedCash)}
                </p>
              </div>
              <Button size="sm" onClick={() => setActiveTab('CLOSE')} className="gap-1 font-bold">
                <Lock className="w-3.5 h-3.5" />
                <span>Begin Daily Close</span>
              </Button>
            </div>
          </div>
        )}

        {/* 2. CASH DROP TO SAFE TAB */}
        {activeTab === 'DROP' && (
          <form onSubmit={handleRecordDrop} className="space-y-3">
            <p className="text-slate-500">
              Transfer mid-day excess cash from the drawer to the secure pharmacy safe:
            </p>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                Amount to Drop to Safe ({ENV.DEFAULT_CURRENCY}) *
              </label>
              <input
                type="number"
                step="any"
                min="1"
                placeholder="e.g. 25000"
                value={dropAmount}
                onChange={(e) => setDropAmount(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl font-mono font-bold text-sm"
                required
                autoFocus
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">
                Audit Notes / Drop Reference
              </label>
              <input
                type="text"
                placeholder="e.g. 2:00 PM mid-day safe deposit handed to Manager"
                value={dropNotes}
                onChange={(e) => setDropNotes(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="secondary" type="button" onClick={() => setActiveTab('SUMMARY')}>
                Back
              </Button>
              <Button type="submit" disabled={isSubmittingDrop} className="gap-1.5">
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>{isSubmittingDrop ? 'Recording...' : 'Record Cash Drop'}</span>
              </Button>
            </div>
          </form>
        )}

        {/* 3. CLOSE REGISTER TAB (BLIND DENOMINATION COUNT) */}
        {activeTab === 'CLOSE' && (
          <div className="space-y-3">
            <p className="text-slate-500">
              Count all physical cash and coins in the drawer to calculate end-of-day shift reconciliation:
            </p>

            {/* Denomination Matrix */}
            <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border">
              {[
                { label: `${ENV.CURRENCY_SYMBOL}5,000 Notes`, key: '5000', val: denom5000 },
                { label: `${ENV.CURRENCY_SYMBOL}1,000 Notes`, key: '1000', val: denom1000 },
                { label: `${ENV.CURRENCY_SYMBOL}500 Notes`, key: '500', val: denom500 },
                { label: `${ENV.CURRENCY_SYMBOL}100 Notes`, key: '100', val: denom100 },
                { label: `${ENV.CURRENCY_SYMBOL}50 Notes`, key: '50', val: denom50 },
                { label: `${ENV.CURRENCY_SYMBOL}20 Notes`, key: '20', val: denom20 }
              ].map(({ label, key, val }) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">{label}:</span>
                  <input
                    type="number"
                    min="0"
                    value={val}
                    onChange={(e) => updateDenom(key, e.target.value)}
                    className="w-16 px-2 py-1 text-center font-bold font-mono border rounded bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              ))}
              <div className="col-span-2 flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-300 font-medium">All Coins Total ({ENV.DEFAULT_CURRENCY}):</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={denomCoins}
                  onChange={(e) => updateDenom('coins', e.target.value)}
                  className="w-24 px-2 py-1 text-center font-bold font-mono border rounded bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            {/* Total Counted vs Expected */}
            <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl space-y-1 font-mono text-xs">
              <div className="flex justify-between">
                <span>Counted Cash:</span>
                <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {formatLKR(countedNum)}
                </strong>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Expected Cash:</span>
                <span>{formatLKR(expectedCash)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                <span>Variance:</span>
                <span
                  className={`font-bold ${
                    variance === 0
                      ? 'text-emerald-600'
                      : variance > 0
                      ? 'text-teal-600'
                      : 'text-rose-600'
                  }`}
                >
                  {variance === 0 ? '0.00 (Balanced)' : variance > 0 ? `+${formatLKR(variance)} (Surplus)` : `${formatLKR(variance)} (Shortage)`}
                </span>
              </div>
            </div>

            <input
              type="text"
              placeholder="Closing notes / comments..."
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs"
            />

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="secondary" type="button" onClick={() => setActiveTab('SUMMARY')}>
                Back
              </Button>
              <Button onClick={handleCloseSession} disabled={isClosing} variant="danger" className="gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>{isClosing ? 'Closing Register...' : 'Confirm Daily Cash Closing'}</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

