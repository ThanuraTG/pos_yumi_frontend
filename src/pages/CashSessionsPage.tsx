import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DollarSign,
  ShieldAlert,
  CheckCircle2,
  Lock,
  ArrowDownRight,
  CreditCard,
  Landmark,
  Wallet,
  Calendar,
  Clock,
  Eye,
  Printer,
  Receipt
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDate, formatDateTime } from '../utils/date';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { Input } from '../components/common/Input';
import { ThermalReceiptPreview } from '../components/pos/ThermalReceiptPreview';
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

  // Daily & Shift Payments Viewer state (Defaults strictly to TODAY for daily reset)
  const [sessionScope, setSessionScope] = useState<'TODAY' | 'CUSTOM' | 'SHIFT'>('TODAY');
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<'ALL' | 'CASH' | 'CARD' | 'BANK'>('ALL');
  const [viewInvoice, setViewInvoice] = useState<any>(null);
  const [previewInvoice, setPreviewInvoice] = useState<any>(null);

  // Load Expense Categories
  const { data: expenseCategories = [] } = useQuery({
    queryKey: ['session-expense-cats'],
    queryFn: async () => (await apiClient.get('/expenses/categories')) || []
  });

  // Load Sales Invoices and Payments strictly for current day (Daily - දවස ගානේ) or selected date
  const { data: sessionInvoicesData, isLoading: isLoadingInvoices, refetch: refetchInvoices } = useQuery({
    queryKey: ['cash-session-invoices', activeSession?.id, sessionScope, selectedDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('limit', '250');
      if (sessionScope === 'CUSTOM' && selectedDate) {
        params.append('date', selectedDate);
      } else if (sessionScope === 'SHIFT' && activeSession?.id) {
        params.append('cashSessionId', String(activeSession.id));
      } else {
        // Daily scope: strictly today's sales
        params.append('date', 'today');
      }
      return await apiClient.get(`/sales/invoices?${params.toString()}`);
    }
  });

  const sessionInvoices: any[] = sessionInvoicesData?.items || [];

  // Live real-time summary calculation across the loaded daily/shift bills
  const liveSummary = useMemo(() => {
    let cashSales = 0;
    let cardSales = 0;
    let bankSales = 0;
    let totalSales = 0;
    let invoiceCount = 0;

    for (const inv of sessionInvoices) {
      if (inv.status === 'VOIDED') continue;
      invoiceCount++;
      totalSales += Number(inv.grandTotal || 0);

      if (inv.payments && inv.payments.length > 0) {
        let invCashPaid = 0;
        for (const p of inv.payments) {
          const amt = Number(p.amount || 0);
          if (p.paymentMethod === 'CASH') invCashPaid += amt;
          else if (p.paymentMethod === 'CREDIT_CARD' || p.paymentMethod === 'DEBIT_CARD') cardSales += amt;
          else if (p.paymentMethod === 'BANK_TRANSFER' || p.paymentMethod === 'LANKAPAY_QR') bankSales += amt;
        }
        const change = Number(inv.changeAmount || 0);
        cashSales += invCashPaid > Number(inv.grandTotal || 0) ? Math.max(0, invCashPaid - change) : invCashPaid;
      } else if (Number(inv.amountPaid || 0) > 0) {
        cashSales += Number(inv.grandTotal || 0);
      }
    }

    return {
      cashSales,
      cardSales,
      bankSales,
      totalSales,
      invoiceCount
    };
  }, [sessionInvoices]);

  // Filtered invoices by selected payment category
  const filteredInvoices = useMemo(() => {
    if (paymentMethodFilter === 'ALL') return sessionInvoices;
    return sessionInvoices.filter((inv) => {
      if (!inv.payments || inv.payments.length === 0) {
        return paymentMethodFilter === 'CASH';
      }
      return inv.payments.some((p: any) => {
        if (paymentMethodFilter === 'CASH') return p.paymentMethod === 'CASH';
        if (paymentMethodFilter === 'CARD') return p.paymentMethod === 'CREDIT_CARD' || p.paymentMethod === 'DEBIT_CARD';
        if (paymentMethodFilter === 'BANK') return p.paymentMethod === 'BANK_TRANSFER' || p.paymentMethod === 'LANKAPAY_QR';
        return false;
      });
    });
  }, [sessionInvoices, paymentMethodFilter]);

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
      refetchInvoices();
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
      if (!catId) {
        toast.warning('Please select an expense category.');
        setIsSubmittingExpense(false);
        return;
      }
      const expAmt = parseFloat(expenseAmount);
      if (isNaN(expAmt) || expAmt <= 0) {
        toast.warning('Please enter a valid positive expense amount.');
        setIsSubmittingExpense(false);
        return;
      }

      await apiClient.post('/expenses', {
        categoryId: catId,
        amount: expAmt,
        description: expenseDesc,
        expenseDate: new Date().toISOString(),
        cashSessionId: activeSession?.id
      });
      setIsExpenseModalOpen(false);
      setExpenseAmount('');
      setExpenseDesc('');
      toast.success('Petty cash disbursement recorded and deducted from active register till.');
      refetchActive();
      refetchInvoices();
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
    const counted = parseFloat(countedCashInput);
    if (isNaN(counted) || counted < 0) {
      toast.warning('Please enter a valid non-negative counted cash amount.');
      return;
    }
    try {
      const result: any = await apiClient.post('/cash-sessions/close', {
        countedCash: counted,
        notes: closureNotes
      });
      setActiveSession(null);
      setIsCloseModalOpen(false);
      setLastClosedResult(result);
      refetch();
      refetchActive();
      refetchInvoices();
      toast.success('Shift closed successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to close shift');
    }
  };

  const effectiveCashSales = liveSummary.cashSales;
  const effectiveCardSales = liveSummary.cardSales;
  const effectiveBankSales = liveSummary.bankSales;
  const effectiveExpectedCash =
    Number(activeSession?.openingFloat || 0) +
    effectiveCashSales -
    Number(activeSession?.totalCashRefunds || 0) -
    Number(activeSession?.totalExpenses || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Cash Register & Shift Control</h2>
          <p className="text-xs text-slate-500">
            Real-time daily payments breakdown (Cash, Card, Bank), float control, and blind-count reconciliation
          </p>
        </div>
        {isOpen && (
          <div className="flex flex-wrap gap-2">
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

      {/* Payment Category KPI Cards: Cash / Card / Bank / Total (Strictly Daily) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Cash Category */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
              CASH
            </span>
            <h3 className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
              {formatLKR(liveSummary.cashSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              Physical cash collected in till {sessionScope === 'TODAY' ? 'today' : ''}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        {/* Card / Credit Category */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-800/60 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider block mb-1">
              CARD / CREDIT
            </span>
            <h3 className="text-xl font-bold font-mono text-blue-700 dark:text-blue-400">
              {formatLKR(liveSummary.cardSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              POS Terminal Card Settlements {sessionScope === 'TODAY' ? 'today' : ''}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        {/* Bank / QR Category */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-purple-200 dark:border-purple-800/60 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider block mb-1">
              BANK / QR
            </span>
            <h3 className="text-xl font-bold font-mono text-purple-700 dark:text-purple-400">
              {formatLKR(liveSummary.bankSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              Bank Transfers & LankaPay QR {sessionScope === 'TODAY' ? 'today' : ''}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Landmark className="w-6 h-6" />
          </div>
        </div>

        {/* Total Turnover */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              TOTAL REVENUE ({sessionScope === 'TODAY' ? 'TODAY' : sessionScope === 'CUSTOM' ? selectedDate : 'SHIFT'})
            </span>
            <h3 className="text-xl font-bold font-mono text-slate-900 dark:text-white">
              {formatLKR(liveSummary.totalSales)}
            </h3>
            <span className="text-[11px] text-slate-400 mt-0.5 block">
              {liveSummary.invoiceCount} bill(s) processed
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Active Shift Panel */}
      {isOpen ? (
        <div className="p-6 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Current Shift: ACTIVE</h3>
                <Badge variant="success">Register OPEN</Badge>
                <span className="text-[11px] bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full font-semibold">
                  Today ({new Date().toLocaleDateString('en-GB')})
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily Register for {formatDate(activeSession?.openedAt || new Date().toISOString())} • Cashier: {activeSession?.user?.fullName || 'Cashier'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-right">
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Opening Float</p>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-mono">
                {formatLKR(activeSession?.openingFloat || 0)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Cash Sales</p>
              <p className="text-base sm:text-lg font-bold text-emerald-600 font-mono">
                +{formatLKR(effectiveCashSales)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Card Sales</p>
              <p className="text-base sm:text-lg font-bold text-blue-600 font-mono">
                +{formatLKR(effectiveCardSales)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Bank / QR</p>
              <p className="text-base sm:text-lg font-bold text-purple-600 font-mono">
                +{formatLKR(effectiveBankSales)}
              </p>
            </div>
            {Number(activeSession?.totalCashRefunds || 0) > 0 && (
              <div>
                <p className="text-[11px] text-slate-400 uppercase font-semibold">Refunds</p>
                <p className="text-base sm:text-lg font-bold text-rose-600 font-mono">
                  -{formatLKR(activeSession?.totalCashRefunds || 0)}
                </p>
              </div>
            )}
            <div className="pl-3 border-l border-emerald-200 dark:border-emerald-800">
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Drawer Expected</p>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-mono">
                {formatLKR(effectiveExpectedCash)}
              </p>
            </div>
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

      {/* Daily & Shift Payment Transactions Viewer (දවස ගානේ වෙන Payments බලාගැනීම) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <span>Shift & Daily Payment Transactions </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Detailed list of invoices and payment channels (Cash, Card, Bank/QR) recorded on this register
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Switcher: Today (Daily) vs Specific Date vs Shift */}
            <div className="flex flex-wrap items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setSessionScope('TODAY')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  sessionScope === 'TODAY'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Today</span>
              </button>

              <div className="flex items-center gap-1 px-1">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSessionScope('CUSTOM');
                  }}
                  className={`px-2 py-1 rounded-lg text-xs border font-medium transition-all ${
                    sessionScope === 'CUSTOM'
                      ? 'bg-white dark:bg-slate-900 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold'
                      : 'bg-transparent border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                  title="Filter by Specific Date (වෙනත් දිනයක් තෝරන්න)"
                />
              </div>

              <button
                type="button"
                onClick={() => setSessionScope('SHIFT')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  sessionScope === 'SHIFT'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                All Shift Records
              </button>
            </div>

            {/* Payment Category Filter Buttons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPaymentMethodFilter('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  paymentMethodFilter === 'ALL'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                All ({sessionInvoices.length})
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethodFilter('CASH')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  paymentMethodFilter === 'CASH'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
                }`}
              >
                Cash
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethodFilter('CARD')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  paymentMethodFilter === 'CARD'
                    ? 'bg-blue-600 text-white'
                    : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 hover:bg-blue-100'
                }`}
              >
                Card
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethodFilter('BANK')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  paymentMethodFilter === 'BANK'
                    ? 'bg-purple-600 text-white'
                    : 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 hover:bg-purple-100'
                }`}
              >
                Bank/QR
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Time</th>
                <th className="px-6 py-3">Invoice #</th>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Payment Channel</th>
                <th className="px-6 py-3">Reference / Slip</th>
                <th className="px-6 py-3 text-right">Amount (LKR)</th>
                <th className="px-6 py-3">Cashier</th>
                <th className="px-6 py-3 text-center">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoadingInvoices ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-slate-400">
                    Loading shift payment transactions...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-slate-400">
                    No payment records found for this category.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv: any) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    onClick={() => setViewInvoice(inv)}
                  >
                    <td className="px-6 py-3.5 text-slate-500 font-mono">
                      {formatDateTime(inv.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                      <span className="hover:text-emerald-600 transition-colors">{inv.invoiceNumber}</span>
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {inv.customer?.name || 'Walk-in Customer'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      {inv.payments && inv.payments.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {inv.payments.map((p: any, idx: number) => {
                            const method = p.paymentMethod;
                            const isCash = method === 'CASH';
                            const isCard = method === 'CREDIT_CARD' || method === 'DEBIT_CARD';
                            const isBank = method === 'BANK_TRANSFER' || method === 'LANKAPAY_QR';
                            return (
                              <span
                                key={idx}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isCash
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                    : isCard
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                    : isBank
                                    ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {isCash ? 'CASH' : isCard ? 'CARD' : isBank ? 'BANK/QR' : method}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          CASH
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-slate-500 text-[11px]">
                      {inv.payments?.find((p: any) => p.referenceCode)?.referenceCode || '-'}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatLKR(inv.grandTotal)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">
                      {inv.cashier?.fullName || 'Cashier'}
                    </td>
                    <td className="px-6 py-3.5 text-center">
                      <Badge variant={inv.status === 'COMPLETED' ? 'success' : inv.status === 'VOIDED' ? 'danger' : 'warning'}>
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setViewInvoice(inv)}
                        className="gap-1 text-slate-700 dark:text-slate-300"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>View</span>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Session History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">Past Shift Closures & Z-Reports</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3">Cashier</th>
                <th className="px-5 py-3">Opened At</th>
                <th className="px-5 py-3">Closed At</th>
                <th className="px-5 py-3 text-right">Opening Float</th>
                <th className="px-5 py-3 text-right text-emerald-600">Cash Sales</th>
                <th className="px-5 py-3 text-right text-blue-600">Card Sales</th>
                <th className="px-5 py-3 text-right text-purple-600">Bank / QR</th>
                <th className="px-5 py-3 text-right">Counted Cash</th>
                <th className="px-5 py-3 text-right">Variance</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sessionHistory?.items?.map((s: any) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white">{s.user?.fullName}</td>
                  <td className="px-5 py-3.5 text-slate-500">{formatDateTime(s.openedAt)}</td>
                  <td className="px-5 py-3.5 text-slate-500">{formatDateTime(s.closedAt)}</td>
                  <td className="px-5 py-3.5 text-right font-mono">{formatLKR(s.openingFloat)}</td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-600">
                    {formatLKR(s.totalCashSales || 0)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-blue-600">
                    {formatLKR(s.totalCardSales || 0)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-purple-600">
                    {formatLKR(s.totalBankSales || 0)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold">{formatLKR(s.closingAmount || 0)}</td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold">
                    <span className={Number(s.variance || 0) < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                      {formatLKR(s.variance || 0)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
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
              label="Reason / Description *"
              required
              placeholder="e.g. Tea & snacks for staff"
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" type="button" onClick={() => setIsExpenseModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingExpense}>
                {isSubmittingExpense ? 'Recording...' : 'Disburse Petty Cash'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Close Shift Modal (Blind Count Denominations) */}
      {isCloseModalOpen && (
        <Modal
          isOpen={isCloseModalOpen}
          onClose={() => setIsCloseModalOpen(false)}
          title="Close Register Shift (Blind Cash Count)"
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-900 dark:text-amber-200 space-y-1">
              <span className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Blind Count Enforced
              </span>
              <p className="text-[11px] opacity-80">
                Enter your physical cash drawer count by counting each denomination below. The system will compare against expected register totals to compute your variance.
              </p>
            </div>

            {/* Denomination Counter Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Rs. 5000 x</label>
                <input
                  type="number"
                  min="0"
                  value={denom5000}
                  onChange={(e) => updateDenom('5000', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Rs. 1000 x</label>
                <input
                  type="number"
                  min="0"
                  value={denom1000}
                  onChange={(e) => updateDenom('1000', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Rs. 500 x</label>
                <input
                  type="number"
                  min="0"
                  value={denom500}
                  onChange={(e) => updateDenom('500', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Rs. 100 x</label>
                <input
                  type="number"
                  min="0"
                  value={denom100}
                  onChange={(e) => updateDenom('100', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Rs. 50 x</label>
                <input
                  type="number"
                  min="0"
                  value={denom50}
                  onChange={(e) => updateDenom('50', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Rs. 20 x</label>
                <input
                  type="number"
                  min="0"
                  value={denom20}
                  onChange={(e) => updateDenom('20', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
              <div className="col-span-2 sm:col-span-3">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-0.5">Coins Total (Rs.)</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={denomCoins}
                  onChange={(e) => updateDenom('coins', e.target.value)}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                />
              </div>
            </div>

            {/* Total Counted Display */}
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">Total Counted Physical Cash:</span>
              <span className="font-mono font-bold text-lg text-emerald-700 dark:text-emerald-300">
                {formatLKR(parseFloat(countedCashInput) || 0)}
              </span>
            </div>

            <Input
              label="Closure Notes (Optional)"
              placeholder="e.g. End of morning rush shift, till balanced"
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" onClick={() => setIsCloseModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleCloseShift}>
                Confirm Shift Closure & Print Z-Report
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Full Invoice Details Modal */}
      {viewInvoice && (
        <Modal
          isOpen={!!viewInvoice}
          onClose={() => setViewInvoice(null)}
          title={`Invoice Details: ${viewInvoice.invoiceNumber}`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Invoice Number</span>
                <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  {viewInvoice.invoiceNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Date & Time</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatDateTime(viewInvoice.createdAt)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Cashier</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewInvoice.cashier?.fullName || 'Cashier'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block uppercase font-medium">Customer</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewInvoice.customer?.name || 'Walk-in Customer'}
                </span>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300">
                Dispensed Medicines ({viewInvoice.items?.length || 0})
              </div>
              <div className="max-h-52 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-700">
                    <tr>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Batch / Exp</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {viewInvoice.items?.map((it: any, idx: number) => (
                      <tr key={idx}>
                        <td className="px-3 py-2">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {it.medicine?.brandName || it.medicineName || 'Medicine'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {it.medicine?.name} {it.medicine?.strength ? `• ${it.medicine.strength}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          <div>{it.batch?.batchNumber || 'N/A'}</div>
                          <div className="text-amber-600 text-[10px]">
                            {it.batch?.expiryDate ? formatDate(it.batch.expiryDate) : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {it.quantity} {it.unit?.unitName || ''}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-600 dark:text-slate-400">
                          {formatLKR(it.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatLKR(it.lineTotal || it.quantity * it.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payments & Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                <span className="font-bold text-slate-700 dark:text-slate-300 block">Payment Channels</span>
                {viewInvoice.payments && viewInvoice.payments.length > 0 ? (
                  viewInvoice.payments.map((p: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between font-mono bg-white dark:bg-slate-800 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 uppercase">
                        {p.paymentMethod} {p.referenceCode ? `(${p.referenceCode})` : ''}
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {formatLKR(p.amount)}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-between font-mono bg-white dark:bg-slate-800 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">CASH</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatLKR(viewInvoice.grandTotal)}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-1 font-mono">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatLKR(viewInvoice.subtotal)}</span>
                </div>
                {Number(viewInvoice.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount:</span>
                    <span>-{formatLKR(viewInvoice.discountAmount)}</span>
                  </div>
                )}
                <div className="pt-1 border-t border-slate-200 dark:border-slate-700 flex justify-between font-bold text-sm text-slate-900 dark:text-white">
                  <span>Grand Total:</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{formatLKR(viewInvoice.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700">
              <Button
                variant="secondary"
                onClick={() => {
                  setPreviewInvoice(viewInvoice);
                }}
                className="gap-1.5"
              >
                <Printer className="w-4 h-4 text-slate-500" />
                <span>Print Receipt</span>
              </Button>
              <Button variant="secondary" onClick={() => setViewInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Thermal Receipt Preview Modal */}
      {previewInvoice && (
        <ThermalReceiptPreview
          isOpen={!!previewInvoice}
          onClose={() => setPreviewInvoice(null)}
          invoice={previewInvoice}
        />
      )}
    </div>
  );
};