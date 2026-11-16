import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DollarSign, ShieldAlert, CheckCircle2, Lock, ArrowDownRight } from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDateTime } from '../utils/date';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { Input } from '../components/common/Input';
import { useCashSessionStore } from '../stores/useCashSessionStore';
import { toast } from '../stores/useToastStore';
import { ENV } from '../config/env';

export const CashSessionsPage: React.FC = () => {
  const { activeSession, isOpen, setActiveSession } = useCashSessionStore();
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [isDropModalOpen, setIsDropModalOpen] = useState(false);
  const [dropAmount, setDropAmount] = useState('');
  const [dropNotes, setDropNotes] = useState('');
  const [isSubmittingDrop, setIsSubmittingDrop] = useState(false);

  // Petty Cash Expense state
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseCategoryId, setExpenseCategoryId] = useState('');
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  // Load Expense Categories
  const { data: expenseCategories = [] } = useQuery({
    queryKey: ['session-expense-cats'],
    queryFn: async () => (await apiClient.get('/expenses/categories')) || []
  });

  // Blind count denomination breakdown (DOC-02 lines 196-200)
  const [denom5000, setDenom5000] = useState('0');
  const [denom1000, setDenom1000] = useState('0');
  const [denom500, setDenom500] = useState('0');
  const [denom100, setDenom100] = useState('0');
  const [denom50, setDenom50] = useState('0');
  const [denom20, setDenom20] = useState('0');
  const [denomCoins, setDenomCoins] = useState('0');

  const [countedCashInput, setCountedCashInput] = useState('');
  const [closureNotes, setClosureNotes] = useState('');
  const [lastClosedResult, setLastClosedResult] = useState<any>(null);

  // Auto-sum denominations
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
    setCountedCashInput(total.toString());
  };

  const handleRecordDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dropAmount || parseFloat(dropAmount) <= 0) {
      toast.warning('Please enter a valid cash drop amount');
      return;
    }
    setIsSubmittingDrop(true);
    try {
      await apiClient.post('/cash-sessions/drop', {
        amount: parseFloat(dropAmount),
        notes: dropNotes || 'Mid-day transfer to safe'
      });
      toast.success(`Mid-day cash drop of ${formatLKR(parseFloat(dropAmount))} recorded.`);
      setIsDropModalOpen(false);
      setDropAmount('');
      setDropNotes('');
      refetchActive();
    } catch (err: any) {
      toast.error(err.message || 'Failed to record cash drop');
    } finally {
      setIsSubmittingDrop(false);
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseAmount || !expenseDesc) {
      toast.warning('Amount and description are required');
      return;
    }
    setIsSubmittingExpense(true);
    try {
      let catId = expenseCategoryId;
      if (!catId && expenseCategories.length > 0) {
        catId = expenseCategories[0].id;
      }
      await apiClient.post('/expenses', {
        categoryId: catId,
        amount: parseFloat(expenseAmount),
        description: expenseDesc,
        expenseDate: new Date().toISOString(),
        cashSessionId: activeSession?.id
      });
      setIsExpenseModalOpen(false);
      setExpenseAmount('');
      setExpenseDesc('');
      toast.success('Petty cash disbursement recorded and deducted from active register till.');
      refetchActive();
    } catch (err: any) {
      toast.error(err.message || 'Failed to record petty cash expense');
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const { refetch: refetchActive } = useQuery({
    queryKey: ['active-cash-session'],
    queryFn: async () => {
      const active: any = await apiClient.get('/cash-sessions/active');
      if (active && active.status === 'OPEN') {
        setActiveSession(active);
      } else {
        setActiveSession(null);
      }
      return active;
    }
  });

  const { data: sessionHistory, refetch } = useQuery({
    queryKey: ['cash-sessions-history'],
    queryFn: async () => await apiClient.get('/cash-sessions?limit=20')
  });

  const handleCloseShift = async () => {
    try {
      const result: any = await apiClient.post('/cash-sessions/close', {
        countedCash: parseFloat(countedCashInput) || 0,
        notes: closureNotes
      });
      setActiveSession(null);
      setIsCloseModalOpen(false);
      setLastClosedResult(result);
      refetch();
      refetchActive();
      toast.success('Shift closed successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to close shift');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Cash Register & Shift Control</h2>
          <p className="text-xs text-slate-500">Opening float management, mid-shift drops, and blind-count reconciliation</p>
        </div>
        {isOpen && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => setIsExpenseModalOpen(true)}
              className="gap-2 text-rose-600 border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/20"
            >
              <DollarSign className="w-4 h-4" />
              <span>Petty Cash</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => setIsDropModalOpen(true)}
              className="gap-2 text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/20"
            >
              <ArrowDownRight className="w-4 h-4" />
              <span>Mid-Day Cash Drop</span>
            </Button>
            <Button variant="danger" onClick={() => setIsCloseModalOpen(true)} className="gap-2">
              <Lock className="w-4 h-4" />
              <span>Close Shift (Blind Count)</span>
            </Button>
          </div>
        )}
      </div>

      {/* Active Shift Panel */}
      {isOpen ? (
        <div className="p-6 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Current Shift: ACTIVE</h3>
                <Badge variant="success">Register OPEN</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Opened at {formatDateTime(activeSession?.openedAt)} • Cashier: {activeSession?.user?.fullName || 'Cashier'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-right">
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold">Opening Float</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{formatLKR(activeSession?.openingFloat)}</p>
            </div>
            {activeSession?.totalCashSales !== undefined && (
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Cash Sales</p>
                <p className="text-xl font-bold text-emerald-600">+{formatLKR(activeSession?.totalCashSales || 0)}</p>
              </div>
            )}
            {Number(activeSession?.totalCashRefunds || 0) > 0 && (
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Refunds</p>
                <p className="text-xl font-bold text-rose-600">-{formatLKR(activeSession?.totalCashRefunds || 0)}</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-6 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-amber-600" />
            <div>
              <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200">No Active Register Session</h4>
              <p className="text-xs text-amber-700 dark:text-amber-400">Open register from the POS Terminal screen to begin trading.</p>
            </div>
          </div>
        </div>
      )}

      {/* Post-Closure Summary Banner if just closed */}
      {lastClosedResult && (
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-2">
          <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Shift Reconciliation Result
          </h4>
          <div className="grid grid-cols-3 gap-4 text-xs font-mono pt-2">
            <div>Expected Cash: <span className="font-bold">{formatLKR(lastClosedResult.expectedAmount)}</span></div>
            <div>Counted Physical Cash: <span className="font-bold">{formatLKR(lastClosedResult.closingAmount)}</span></div>
            <div>
              Variance:{' '}
              <span className={`font-bold ${Number(lastClosedResult.variance) === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {formatLKR(lastClosedResult.variance)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Session History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">Past Shift Closures & Z-Reports</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Cashier</th>
                <th className="px-6 py-3">Opened At</th>
                <th className="px-6 py-3">Closed At</th>
                <th className="px-6 py-3 text-right">Opening Float</th>
                <th className="px-6 py-3 text-right">Counted Cash</th>
                <th className="px-6 py-3 text-right">Variance (Short/Over)</th>
                <th className="px-6 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sessionHistory?.items?.map((s: any) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-white">{s.user?.fullName}</td>
                  <td className="px-6 py-3.5 text-slate-500">{formatDateTime(s.openedAt)}</td>
                  <td className="px-6 py-3.5 text-slate-500">{formatDateTime(s.closedAt)}</td>
                  <td className="px-6 py-3.5 text-right font-mono">{formatLKR(s.openingFloat)}</td>
                  <td className="px-6 py-3.5 text-right font-mono font-bold">{formatLKR(s.closingAmount || 0)}</td>
                  <td className="px-6 py-3.5 text-right font-mono font-bold">
                    <span className={Number(s.variance || 0) < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                      {formatLKR(s.variance || 0)}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-center">
                    <Badge variant={s.status === 'OPEN' ? 'success' : 'neutral'}>{s.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mid-Day Cash Drop Modal */}
      {isDropModalOpen && (
        <Modal
          isOpen={isDropModalOpen}
          onClose={() => setIsDropModalOpen(false)}
          title="Mid-Day Cash Drop (Safe Transfer)"
          maxWidth="sm"
        >
          <form onSubmit={handleRecordDrop} className="space-y-4 text-xs">
            <p className="text-slate-500">
              Transfer surplus cash from counter till to the pharmacy safe. This reduces expected register cash without ending the shift.
            </p>
            <Input
              label={`Cash Drop Amount (${ENV.DEFAULT_CURRENCY}) *`}
              type="number"
              step="any"
              required
              placeholder="e.g. 20000"
              value={dropAmount}
              onChange={(e) => setDropAmount(e.target.value)}
              autoFocus
            />
            <Input
              label="Notes / Safe Envelope Number"
              placeholder="e.g. Mid-day safe drop envelope #4"
              value={dropNotes}
              onChange={(e) => setDropNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" type="button" onClick={() => setIsDropModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingDrop}>
                {isSubmittingDrop ? 'Recording...' : 'Record Safe Drop'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Petty Cash Expense Modal */}
      {isExpenseModalOpen && (
        <Modal
          isOpen={isExpenseModalOpen}
          onClose={() => setIsExpenseModalOpen(false)}
          title="Disburse Petty Cash from Register Till"
          maxWidth="sm"
        >
          <form onSubmit={handleRecordExpense} className="space-y-4 text-xs">
            <p className="text-slate-500">
              Record counter expenses (tea, stationary, courier, emergency supplies). This amount will be deducted from your drawer expected cash balance.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Expense Category
              </label>
              <select
                value={expenseCategoryId}
                onChange={(e) => setExpenseCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {expenseCategories.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label={`Disbursement Amount (${ENV.DEFAULT_CURRENCY}) *`}
              type="number"
              step="any"
              required
              placeholder="e.g. 500"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              autoFocus
            />
            <Input
              label="Reason / Receipt Description *"
              required
              placeholder="e.g. Courier charges for urgent delivery"
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" type="button" onClick={() => setIsExpenseModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingExpense}>
                {isSubmittingExpense ? 'Recording...' : 'Disburse Cash'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Blind Count Shift Closure Modal (DOC-02 lines 194-208) */}
      <Modal isOpen={isCloseModalOpen} onClose={() => setIsCloseModalOpen(false)} title="Blind Shift Closure Cash Count" maxWidth="md">
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Per pharmacy operating procedure, the expected balance is hidden. Enter physical count of notes and coins:
          </p>

          {/* Denomination inputs grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <label className="text-[10px] text-slate-500 font-semibold">{ENV.CURRENCY_SYMBOL}5,000 Notes</label>
              <input
                type="number"
                min="0"
                value={denom5000}
                onChange={(e) => updateDenom('5000', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold">{ENV.CURRENCY_SYMBOL}1,000 Notes</label>
              <input
                type="number"
                min="0"
                value={denom1000}
                onChange={(e) => updateDenom('1000', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold">{ENV.CURRENCY_SYMBOL}500 Notes</label>
              <input
                type="number"
                min="0"
                value={denom500}
                onChange={(e) => updateDenom('500', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold">{ENV.CURRENCY_SYMBOL}100 Notes</label>
              <input
                type="number"
                min="0"
                value={denom100}
                onChange={(e) => updateDenom('100', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold">{ENV.CURRENCY_SYMBOL}50 Notes</label>
              <input
                type="number"
                min="0"
                value={denom50}
                onChange={(e) => updateDenom('50', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-semibold">{ENV.CURRENCY_SYMBOL}20 Notes</label>
              <input
                type="number"
                min="0"
                value={denom20}
                onChange={(e) => updateDenom('20', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
            <div className="col-span-2">
              <label className="text-[10px] text-slate-500 font-semibold">Coins Total ({ENV.DEFAULT_CURRENCY})</label>
              <input
                type="number"
                min="0"
                step="any"
                value={denomCoins}
                onChange={(e) => updateDenom('coins', e.target.value)}
                className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Calculated Total Counted Physical Cash ({ENV.DEFAULT_CURRENCY})
            </label>
            <input
              type="number"
              step="any"
              value={countedCashInput}
              onChange={(e) => setCountedCashInput(e.target.value)}
              className="w-full px-4 py-2.5 text-xl font-bold bg-white dark:bg-slate-900 border rounded-xl font-mono text-center focus:ring-2 focus:ring-emerald-500 text-emerald-600"
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Closure Notes / Discrepancy Explanation (Optional)
            </label>
            <textarea
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border rounded-xl"
              rows={2}
              placeholder={`e.g. ${ENV.CURRENCY_SYMBOL}50 shortage due to coin roundoff`}
            />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setIsCloseModalOpen(false)} className="flex-1">Cancel</Button>
            <Button variant="danger" onClick={handleCloseShift} className="flex-1 font-bold">Submit Count & Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

