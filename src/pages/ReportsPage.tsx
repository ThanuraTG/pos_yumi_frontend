import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Package,
  Calendar,
  Plus,
  AlertTriangle,
  ShieldCheck,
  Download,
  Printer,
  FileSpreadsheet,
  Users,
  Truck,
  RotateCcw,
  Receipt,
  Wallet,
  Award,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
  ShoppingBag,
  CreditCard,
  Building,
  CheckCircle2,
  XCircle,
  FileText,
  Flame,
  Search,
  Filter
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDate, formatDateTime, formatLocalDate } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { toast } from '../stores/useToastStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { ENV } from '../config/env';

type ReportTab =
  | 'SALES'
  | 'PNL'
  | 'STOCK'
  | 'PURCHASES'
  | 'RETURNS'
  | 'CUSTOMERS_SUPPLIERS'
  | 'CASH_PAYMENTS'
  | 'PERFORMANCE_MOVEMENT'
  | 'CONTROLLED';

type SalesPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL' | 'CUSTOM';

export const ReportsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ReportTab>('SALES');
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriod>('DAILY');

  // Date filters
  const todayStr = formatLocalDate(new Date());
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);

  // Quick period changer for Daily / Weekly / Monthly / Annual
  const handlePeriodChange = (period: SalesPeriod) => {
    setSalesPeriod(period);
    const d = new Date();

    if (period === 'DAILY') {
      const today = formatLocalDate(d);
      setDateFrom(today);
      setDateTo(today);
    } else if (period === 'WEEKLY') {
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - 7);
      setDateFrom(formatLocalDate(weekStart));
      setDateTo(formatLocalDate(d));
    } else if (period === 'MONTHLY') {
      const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);
      setDateFrom(formatLocalDate(monthStart));
      setDateTo(formatLocalDate(d));
    } else if (period === 'ANNUAL') {
      const yearStart = new Date(d.getFullYear(), 0, 1);
      setDateFrom(formatLocalDate(yearStart));
      setDateTo(formatLocalDate(d));
    }
  };

  // Add Expense Modal state
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseCategoryId, setExpenseCategoryId] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayStr);
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  // Queries
  const dateParams = dateFrom || dateTo ? `?dateFrom=${dateFrom}&dateTo=${dateTo}` : '';

  // 1. Sales Report
  const { data: salesData, isLoading: salesLoading } = useQuery({
    queryKey: ['report-sales', dateFrom, dateTo],
    enabled: activeTab === 'SALES',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/sales${dateParams}`);
      } catch (e) {
        return {
          summary: {
            totalRevenue: 0,
            totalSales: 0,
            totalTransactions: 0,
            totalOrders: 0,
            totalDiscounts: 0,
            totalCost: 0,
            grossProfit: 0,
            profitMarginPercent: 0,
            averageOrderValue: 0
          },
          transactions: []
        };
      }
    }
  });

  // 2. P&L Statement
  const { data: pnlData, isLoading: pnlLoading, refetch: refetchPnl } = useQuery({
    queryKey: ['report-pnl', dateFrom, dateTo],
    enabled: activeTab === 'PNL',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/pnl${dateParams}`);
      } catch (e) {
        return { financials: { netRevenue: 0, costOfGoodsSold: 0, grossProfit: 0, grossMarginPercent: 0, totalOperatingExpenses: 0, netProfit: 0, netMarginPercent: 0 }, expenseCategories: [] };
      }
    }
  });

  // 3. Stock Asset Valuation & Expiry
  const { data: valuationData, isLoading: valLoading } = useQuery({
    queryKey: ['report-valuation'],
    queryFn: async () => {
      try {
        return await apiClient.get('/reports/stock-valuation');
      } catch (e) {
        return {
          summary: {
            totalValuationAtCost: 0,
            totalStockValueAtCost: 0,
            totalValuationAtRetail: 0,
            totalStockValueAtRetail: 0,
            totalExpectedProfit: 0,
            totalUnits: 0,
            totalItemsInStock: 0,
            totalBatches: 0,
            totalBatchesCount: 0
          },
          batches: [],
          items: []
        };
      }
    }
  });

  const { data: lowStockData, isLoading: lowStockLoading } = useQuery({
    queryKey: ['report-low-stock'],
    enabled: activeTab === 'STOCK',
    queryFn: async () => {
      try {
        return await apiClient.get('/reports/low-stock');
      } catch (e) {
        return { count: 0, items: [] };
      }
    }
  });

  const { data: expiryData = [], isLoading: expiryLoading } = useQuery({
    queryKey: ['report-expiry-batches'],
    enabled: activeTab === 'STOCK',
    queryFn: async () => {
      try {
        return (await apiClient.get('/reports/expiry?days=90')) || [];
      } catch (e: any) {
        toast.error(e?.message || 'Failed to load expiry report');
        return [];
      }
    }
  });

  // 4. Purchases Report
  const { data: purchasesData, isLoading: purchasesLoading } = useQuery({
    queryKey: ['report-purchases', dateFrom, dateTo],
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/purchases${dateParams}`);
      } catch (e) {
        return {
          summary: {
            totalSpend: 0,
            totalPurchases: 0,
            grnCount: 0,
            totalGrnCount: 0,
            totalPaid: 0,
            totalOutstanding: 0
          },
          purchases: [],
          grns: []
        };
      }
    }
  });

  // 5. Returns (Sales & Purchases)
  const { data: salesReturnsData, isLoading: sReturnsLoading } = useQuery({
    queryKey: ['report-sales-returns', dateFrom, dateTo],
    enabled: activeTab === 'RETURNS',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/sales-returns${dateParams}`);
      } catch (e) {
        return {
          summary: {
            totalReturns: 0,
            itemsReturned: 0,
            totalRefunds: 0,
            totalRefunded: 0
          },
          returns: []
        };
      }
    }
  });

  const { data: purchaseReturnsData, isLoading: pReturnsLoading } = useQuery({
    queryKey: ['report-purchase-returns', dateFrom, dateTo],
    enabled: activeTab === 'RETURNS',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/purchase-returns${dateParams}`);
      } catch (e) {
        return { summary: { totalReturns: 0, itemsReturned: 0, totalRefunded: 0 }, returns: [] };
      }
    }
  });

  // 6. Customers & Suppliers
  const { data: customersData, isLoading: customersLoading } = useQuery({
    queryKey: ['report-customers-summary'],
    enabled: activeTab === 'CUSTOMERS_SUPPLIERS',
    queryFn: async () => {
      try {
        return await apiClient.get('/reports/customers-summary');
      } catch (e) {
        return {
          summary: {
            totalCustomers: 0,
            totalOutstanding: 0,
            totalOutstandingBalance: 0,
            topSpendersCount: 0
          },
          topSpenders: [],
          allCustomers: [],
          customers: []
        };
      }
    }
  });

  const { data: suppliersData, isLoading: suppliersLoading } = useQuery({
    queryKey: ['report-suppliers-summary'],
    enabled: activeTab === 'CUSTOMERS_SUPPLIERS',
    queryFn: async () => {
      try {
        return await apiClient.get('/reports/suppliers-summary');
      } catch (e) {
        return { summary: { totalSuppliers: 0, totalPayables: 0 }, suppliers: [] };
      }
    }
  });

  // 7. Cash Flow & Payments
  const { data: cashFlowData } = useQuery({
    queryKey: ['report-cash-flow', dateFrom, dateTo],
    enabled: activeTab === 'CASH_PAYMENTS',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/cash-flow${dateParams}`);
      } catch (e: any) {
        toast.error(e?.message || 'Failed to load cash flow report');
        return {
          summary: {
            cashInflows: 0,
            expensesOutflow: 0,
            refundsOutflow: 0,
            totalOutflows: 0,
            netCashPosition: 0
          }
        };
      }
    }
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['report-payments', dateFrom, dateTo],
    enabled: activeTab === 'CASH_PAYMENTS',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/payments${dateParams}`);
      } catch (e) {
        return { breakdown: [], totalCollected: 0 };
      }
    }
  });

  // 8. Staff Performance & Medicine Movement
  const { data: staffData } = useQuery({
    queryKey: ['report-staff-performance', dateFrom, dateTo],
    enabled: activeTab === 'PERFORMANCE_MOVEMENT',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/staff-performance${dateParams}`);
      } catch (e) {
        return { staff: [] };
      }
    }
  });

  const { data: movementData } = useQuery({
    queryKey: ['report-medicine-movement', dateFrom, dateTo],
    enabled: activeTab === 'PERFORMANCE_MOVEMENT',
    queryFn: async () => {
      try {
        return await apiClient.get(`/reports/medicine-movement${dateParams}`);
      } catch (e) {
        return { bestSelling: [], slowMoving: [] };
      }
    }
  });

  // 9. NMRA Controlled Drugs
  const { data: controlledDrugsData = [] } = useQuery({
    queryKey: ['report-controlled', dateFrom, dateTo],
    enabled: activeTab === 'CONTROLLED',
    queryFn: async () => {
      try {
        return (await apiClient.get(`/reports/regulatory/controlled-drugs${dateParams}`)) || [];
      } catch (e: any) {
        toast.error(e?.message || 'Failed to load controlled drugs register');
        return [];
      }
    }
  });

  const { data: expenseCategories = [] } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => {
      try {
        return (await apiClient.get('/expenses/categories')) || [];
      } catch (e) {
        return [];
      }
    }
  });

  // Universal Export to CSV / Excel
  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: any[][] = [];
    let filename = `${ENV.APP_NAME}_${activeTab}`;

    if (activeTab === 'SALES') {
      filename = `SalesReport_${salesPeriod}`;
      headers = ['Invoice Number', 'Date', 'Cashier', `Subtotal (${ENV.DEFAULT_CURRENCY})`, `Discount (${ENV.DEFAULT_CURRENCY})`, `Grand Total (${ENV.DEFAULT_CURRENCY})`, 'Status'];
      rows = (salesData?.transactions || []).map((t: any) => [
        t.invoiceNumber,
        formatDateTime(t.createdAt),
        t.cashier?.fullName || 'Cashier',
        t.subtotal,
        t.discountAmount,
        t.grandTotal,
        t.status
      ]);
    } else if (activeTab === 'PNL') {
      filename = `ProfitAndLossStatement`;
      headers = ['Category / Item', `Amount (${ENV.DEFAULT_CURRENCY})`];
      rows = [
        ['Net Billed Revenue', pnlData?.financials?.netRevenue || 0],
        ['Cost of Goods Sold (COGS)', pnlData?.financials?.costOfGoodsSold || 0],
        ['Gross Profit', pnlData?.financials?.grossProfit || 0],
        ['Gross Margin %', `${pnlData?.financials?.grossMarginPercent || 0}%`],
        ['Total Operating Expenses', pnlData?.financials?.totalOperatingExpenses || 0],
        ['Net Operating Profit', pnlData?.financials?.netProfit || 0]
      ];
    } else if (activeTab === 'STOCK') {
      filename = `StockValuationReport`;
      headers = ['Medicine Name', 'Brand', 'Batch Number', 'Expiry Date', 'QOH', `Unit Cost (${ENV.DEFAULT_CURRENCY})`, `Retail Price (${ENV.DEFAULT_CURRENCY})`, `Valuation Cost (${ENV.DEFAULT_CURRENCY})`, `Valuation Retail (${ENV.DEFAULT_CURRENCY})`];
      rows = (valuationData?.batches || valuationData?.items || []).map((i: any) => [
        i.medicineName,
        i.brandName,
        i.batchNumber,
        formatDate(i.expiryDate),
        i.quantityOnHand,
        i.costPrice,
        i.sellingPrice,
        i.valuationAtCost,
        i.valuationAtRetail
      ]);
    } else if (activeTab === 'PURCHASES') {
      filename = `PurchasesReport`;
      headers = ['PO/GRN Number', 'Supplier', 'Invoice Ref', 'Date Received', `Total Amount (${ENV.DEFAULT_CURRENCY})`, `Paid (${ENV.DEFAULT_CURRENCY})`, 'Status'];
      rows = (purchasesData?.purchases || purchasesData?.grns || []).map((p: any) => [
        p.purchaseNumber,
        p.supplierName,
        p.supplierInvoiceNo,
        formatDate(p.receivedAt),
        p.totalAmount,
        p.amountPaid,
        p.status
      ]);
    } else if (activeTab === 'RETURNS') {
      filename = `ReturnsReport`;
      headers = ['Return #', 'Type', 'Reference', 'Customer / Supplier', 'Date', `Amount (${ENV.DEFAULT_CURRENCY})`, 'Reason'];
      const sReturns = (salesReturnsData?.returns || []).map((r: any) => [
        r.returnNumber,
        'SALES RETURN',
        r.invoiceNumber,
        r.customerName,
        formatDate(r.createdAt),
        r.refundTotal,
        r.reason
      ]);
      const pReturns = (purchaseReturnsData?.returns || []).map((r: any) => [
        r.returnNumber,
        'PURCHASE RETURN',
        '-',
        r.supplierName,
        formatDate(r.createdAt),
        r.totalAmount,
        r.notes || 'Supplier Debit'
      ]);
      rows = [...sReturns, ...pReturns];
    } else if (activeTab === 'CUSTOMERS_SUPPLIERS') {
      filename = `Customers_Suppliers_Ledger`;
      headers = ['Name', 'Phone', 'Type', `Outstanding Balance (${ENV.DEFAULT_CURRENCY})`, `Total Lifetime Volume (${ENV.DEFAULT_CURRENCY})`];
      const custRows = (customersData?.allCustomers || customersData?.topSpenders || customersData?.customers || []).map((c: any) => [
        c.name,
        c.phone,
        'CUSTOMER',
        Number(c.outstandingBalance || 0).toFixed(2),
        Number(c.totalSpend || 0).toFixed(2)
      ]);
      const supRows = (suppliersData?.suppliers || []).map((s: any) => [
        s.name,
        s.phone,
        'SUPPLIER',
        Number(s.currentBalance || 0).toFixed(2),
        Number(s.totalPurchased || 0).toFixed(2)
      ]);
      rows = [...custRows, ...supRows];
    } else if (activeTab === 'CASH_PAYMENTS') {
      filename = `CashFlow_Payments_${salesPeriod}`;
      headers = ['Category / Tender Metric', `Inflow (${ENV.DEFAULT_CURRENCY})`, `Outflow (${ENV.DEFAULT_CURRENCY})`, `Net (${ENV.DEFAULT_CURRENCY})`];
      const cfSummary = cashFlowData?.summary || {};
      rows = [
        ['Cash Inflows (Sales Cash)', cfSummary.cashInflows ?? cfSummary.totalInflow ?? 0, '-', '-'],
        ['Operating Expenses Outflow', '-', cfSummary.expensesOutflow ?? 0, '-'],
        ['Cash Refunds Outflow', '-', cfSummary.refundsOutflow ?? 0, '-'],
        ['Total Cash Outflows', '-', cfSummary.totalOutflows ?? cfSummary.totalOutflow ?? 0, '-'],
        ['Net Cash Position', '-', '-', cfSummary.netCashPosition ?? cfSummary.netCashFlow ?? 0],
        ...((paymentsData?.breakdown || []).map((p: any) => [
          `Payment Mode: ${p.method}`,
          p.totalAmount || 0,
          `Count: ${p.count || 0}`,
          '-'
        ]))
      ];
    } else if (activeTab === 'PERFORMANCE_MOVEMENT') {
      filename = `MedicineMovement_StaffPerformance`;
      headers = ['Type', 'Name / Cashier', 'Metric 1', 'Metric 2', 'Metric 3'];
      const best = (movementData?.bestSelling || []).map((m: any) => [
        'BEST SELLING MEDICINE',
        `${m.brandName} (${m.name})`,
        `Units: ${m.unitsSold}`,
        `Revenue: ${m.salesRevenue}`,
        `Stock: ${m.currentStock}`
      ]);
      const staff = (staffData?.staff || []).map((st: any) => [
        'STAFF PERFORMANCE',
        st.fullName,
        `Invoices: ${st.invoicesCount}`,
        `Sales: ${st.totalRevenue}`,
        `Discounts: ${st.totalDiscounts}`
      ]);
      rows = [...best, ...staff];
    } else if (activeTab === 'CONTROLLED') {
      filename = `ControlledDrugsRegister_${salesPeriod}`;
      headers = ['Date Dispensed', 'Invoice Number', 'Patient / Customer', 'Medicine Name', 'Batch Number', 'Quantity', 'Doctor Name', 'SLMC No'];
      rows = (controlledDrugsData?.transactions || (Array.isArray(controlledDrugsData) ? controlledDrugsData : [])).map((cd: any) => [
        formatDateTime(cd.dispensedAt || cd.date || cd.createdAt),
        cd.invoiceNumber || '-',
        cd.patientName || cd.customerName || 'Walk-in',
        cd.medicineName || '-',
        cd.batchNumber || '-',
        cd.quantityDispensed ?? cd.quantity ?? 0,
        cd.doctorName || '-',
        cd.doctorSlmcNo || '-'
      ]);
    } else {
      filename = `ReportExport`;
      headers = ['Col1', 'Col2'];
      rows = [['No data', '-']];
    }

    if (rows.length === 0) {
      toast.warning('No data rows to export for the active report.');
      return;
    }

    const csvContent = [
      headers.join(','),
      ...rows.map((e) => e.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const pharmacyPrefix = (useSettingsStore.getState().settings.PHARMACY_NAME || ENV.PHARMACY_NAME || ENV.APP_NAME)
      .replace(/[^a-zA-Z0-9]/g, '_')
      .replace(/_+/g, '_');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${pharmacyPrefix}_${filename}_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Report exported to CSV successfully');
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseCategoryId || !expenseAmount || !expenseDescription) {
      toast.warning('Please fill all required expense fields');
      return;
    }
    setIsSubmittingExpense(true);
    try {
      await apiClient.post('/expenses', {
        categoryId: expenseCategoryId,
        amount: parseFloat(expenseAmount),
        description: expenseDescription,
        expenseDate
      });
      setIsExpenseModalOpen(false);
      setExpenseCategoryId('');
      setExpenseAmount('');
      setExpenseDescription('');
      refetchPnl();
      toast.success('Expense recorded successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to record expense');
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  // Metric derivations
  const grossRevenue = salesData?.summary?.totalRevenue || pnlData?.financials?.netRevenue || 0;
  const netProfit = pnlData?.financials?.netProfit || 0;
  const valuationAtCost = valuationData?.summary?.totalValuationAtCost || 0;
  const totalStockUnits = valuationData?.summary?.totalUnitsOnHand ?? valuationData?.summary?.totalUnits ?? 0;
  const totalPurchases = purchasesData?.summary?.totalSpend || 0;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-emerald-600" />
            <span>Reports & Business Intelligence</span>
          </h2>
          <p className="text-xs text-slate-500">
            Comprehensive financial statements, sales reports, inventory valuations, returns, cash flow, and regulatory registers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setIsExpenseModalOpen(true)} className="gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            <span>Record Expense</span>
          </Button>
          <Button variant="secondary" onClick={handleExportCsv} className="gap-1.5 text-xs text-slate-700 dark:text-slate-300">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export to Excel (CSV)</span>
          </Button>
          <Button variant="primary" onClick={() => window.print()} className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white">
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </Button>
        </div>
      </div>

      {/* Period Quick Select & Date Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Period Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">Period:</span>
          {[
            { id: 'DAILY', label: 'Daily Sales' },
            { id: 'WEEKLY', label: 'Weekly Sales' },
            { id: 'MONTHLY', label: 'Monthly Sales' },
            { id: 'ANNUAL', label: 'Annual Sales' },
            { id: 'CUSTOM', label: 'Custom Range' }
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => handlePeriodChange(p.id as any)}
              className={`px-3 py-1.5 text-xs rounded-xl font-bold transition-all ${
                salesPeriod === p.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Date Pickers */}
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <label className="text-slate-400 font-semibold">From:</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setSalesPeriod('CUSTOM');
              }}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-slate-400 font-semibold">To:</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setSalesPeriod('CUSTOM');
              }}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
            />
          </div>
        </div>
      </div>

      {/* Top KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Gross Sales Revenue</p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{formatLKR(grossRevenue)}</p>
          <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">{salesData?.summary?.totalTransactions || 0} Invoices billed</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Net Operating Profit</p>
          <p className="text-xl font-black text-emerald-600 mt-1">{formatLKR(netProfit)}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Margin: {pnlData?.financials?.netMarginPercent || 0}%</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Stock Asset Valuation</p>
          <p className="text-xl font-black text-violet-600 mt-1">{formatLKR(valuationAtCost)}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">At landed batch cost</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Procurement Spend</p>
          <p className="text-xl font-black text-amber-500 mt-1">{formatLKR(totalPurchases)}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Total GRN inward</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm col-span-2 sm:col-span-1">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Net Cash Position</p>
          <p className="text-xl font-black text-emerald-600 mt-1">
            {formatLKR(cashFlowData?.summary?.netCashPosition || 0)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">Inflows vs Outflows</p>
        </div>
      </div>

      {/* Main Report Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-2 text-xs font-bold overflow-x-auto pb-2">
        {[
          { id: 'SALES', label: '1. Sales Reports (Daily/Weekly/Monthly/Annual)', icon: ShoppingBag },
          { id: 'PNL', label: '2. Profit & Loss Statement', icon: TrendingUp },
          { id: 'STOCK', label: '3. Stock & Expiry Reports', icon: Package },
          { id: 'PURCHASES', label: '4. Purchase Reports', icon: Truck },
          { id: 'RETURNS', label: '5. Sales & Purchase Returns', icon: RotateCcw },
          { id: 'CUSTOMERS_SUPPLIERS', label: '6. Customers & Suppliers', icon: Users },
          { id: 'CASH_PAYMENTS', label: '7. Cash Flow & Payments', icon: Wallet },
          { id: 'PERFORMANCE_MOVEMENT', label: '8. Fast/Slow Moving & Staff', icon: Flame },
          { id: 'CONTROLLED', label: '9. NMRA Dangerous Drugs', icon: ShieldCheck }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: SALES REPORTS (Daily, Weekly, Monthly, Annual) */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'SALES' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Total Sales Revenue</p>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {formatLKR(salesData?.summary?.totalRevenue || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Discounts Granted</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {formatLKR(salesData?.summary?.totalDiscounts || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Invoices Processed</p>
              <h3 className="text-xl font-extrabold text-emerald-600 mt-1">
                {salesData?.summary?.totalTransactions || 0} Invoices
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Average Basket Value</p>
              <h3 className="text-xl font-extrabold text-violet-600 mt-1">
                {formatLKR(salesData?.summary?.averageTicketValue || 0)}
              </h3>
            </div>
          </div>

          {/* Sales Transaction History Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                Sales Transaction Ledger ({salesData?.transactions?.length || 0} Invoices)
              </h4>
              <span className="text-xs text-slate-400 font-mono">Period: {dateFrom} to {dateTo}</span>
            </div>
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase tracking-wider border-b sticky top-0 z-10">
                  <tr>
                    <th className="px-6 py-3">Invoice #</th>
                    <th className="px-6 py-3">Timestamp</th>
                    <th className="px-6 py-3">Cashier</th>
                    <th className="px-6 py-3 text-center">Items</th>
                    <th className="px-6 py-3 text-right">Subtotal</th>
                    <th className="px-6 py-3 text-right">Discount</th>
                    <th className="px-6 py-3 text-right">Grand Total</th>
                    <th className="px-6 py-3 text-center">Tender</th>
                    <th className="px-6 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {salesLoading ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-slate-400">Loading sales records...</td>
                    </tr>
                  ) : (!salesData?.transactions || salesData.transactions.length === 0) ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-slate-400">No sales transactions recorded for this period.</td>
                    </tr>
                  ) : (
                    salesData.transactions.map((tx: any) => (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-6 py-3.5 font-mono font-bold text-slate-900 dark:text-white">{tx.invoiceNumber}</td>
                        <td className="px-6 py-3.5 text-slate-500">{formatDateTime(tx.createdAt)}</td>
                        <td className="px-6 py-3.5 font-medium">{tx.cashier?.fullName || 'Cashier'}</td>
                        <td className="px-6 py-3.5 text-center font-mono">{tx.items?.length || 0}</td>
                        <td className="px-6 py-3.5 text-right font-mono text-slate-600">{formatLKR(tx.subtotal)}</td>
                        <td className="px-6 py-3.5 text-right font-mono text-emerald-600">
                          {Number(tx.discountAmount) > 0 ? `-${formatLKR(tx.discountAmount)}` : '-'}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">{formatLKR(tx.grandTotal)}</td>
                        <td className="px-6 py-3.5 text-center">
                          {tx.payments?.map((p: any) => (
                            <span key={p.id} className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded mr-1">
                              {p.paymentMethod}
                            </span>
                          ))}
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <Badge variant={tx.status === 'COMPLETED' ? 'success' : 'neutral'}>{tx.status}</Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: PROFIT & LOSS STATEMENT */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'PNL' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Gross Revenue</p>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {formatLKR(pnlData?.financials?.netRevenue || 0)}
              </h3>
              <p className="text-xs text-emerald-600 mt-0.5">Total billed sales</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Cost of Goods Sold (COGS)</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {formatLKR(pnlData?.financials?.costOfGoodsSold || 0)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Historical batch cost basis</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Gross Profit</p>
              <h3 className="text-xl font-extrabold text-emerald-600 mt-1">
                {formatLKR(pnlData?.financials?.grossProfit || 0)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Margin: {pnlData?.financials?.grossMarginPercent || 0}%</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Net Operating Profit</p>
              <h3 className="text-xl font-extrabold text-violet-600 mt-1">
                {formatLKR(pnlData?.financials?.netProfit || 0)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Overhead: -{formatLKR(pnlData?.financials?.totalOperatingExpenses || 0)}</p>
            </div>
          </div>

          {/* Operating Overhead Breakdown */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Operating Overhead Expenses</h4>
              <Button size="sm" onClick={() => setIsExpenseModalOpen(true)} className="gap-1.5 text-xs">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Expense</span>
              </Button>
            </div>
            <div className="p-6">
              {pnlData?.expensesBreakdown?.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No operating expenses recorded for this period.</p>
              ) : (
                <div className="space-y-2">
                  {pnlData?.expensesBreakdown?.map((e: any) => (
                    <div key={e.id} className="flex justify-between items-center text-xs py-2 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{e.category?.name}</span>
                        <p className="text-slate-400">{e.description} • {formatDate(e.expenseDate)}</p>
                      </div>
                      <span className="font-mono font-bold text-rose-600">-{formatLKR(e.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 3: STOCK, LOW STOCK, EXPIRED & NEAR EXPIRY REPORTS */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'STOCK' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Stock Valuation (Cost)</p>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {formatLKR(valuationData?.summary?.totalValuationAtCost || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Stock Valuation (Retail)</p>
              <h3 className="text-xl font-extrabold text-emerald-600 mt-1">
                {formatLKR(valuationData?.summary?.totalValuationAtRetail || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Low Stock Alerts</p>
              <h3 className="text-xl font-extrabold text-amber-500 mt-1">
                {lowStockData?.totalAlerts || 0} Items
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Expiring in 90 Days</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {expiryData.length} Batches
              </h3>
            </div>
          </div>

          {/* Section 1: Low Stock Report */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Low Stock Reorder Report ({lowStockData?.totalAlerts || 0} Medicines Triggered)</span>
              </h4>
            </div>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                  <tr>
                    <th className="px-6 py-2.5">SKU</th>
                    <th className="px-6 py-2.5">Brand / Medicine</th>
                    <th className="px-6 py-2.5 text-right">Current Stock</th>
                    <th className="px-6 py-2.5 text-right">Reorder Point</th>
                    <th className="px-6 py-2.5 text-right">Shortfall</th>
                    <th className="px-6 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(lowStockData?.items || []).map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono text-slate-500">{item.skuCode}</td>
                      <td className="px-6 py-3 font-bold text-slate-900 dark:text-white">{item.brandName} ({item.name})</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-rose-600">{item.currentStock}</td>
                      <td className="px-6 py-3 text-right font-mono text-slate-500">{item.reorderLevel}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-amber-600">+{item.shortfall}</td>
                      <td className="px-6 py-3 text-center">
                        <Badge variant="danger">LOW STOCK</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Near Expiry & Expired Medicine Report */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-rose-500" />
                <span>Expired & Near-Expiry Batches Report (FEFO Priority)</span>
              </h4>
            </div>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                  <tr>
                    <th className="px-6 py-2.5">Medicine</th>
                    <th className="px-6 py-2.5">Batch Number</th>
                    <th className="px-6 py-2.5">Expiry Date</th>
                    <th className="px-6 py-2.5 text-right">Units on Hand</th>
                    <th className="px-6 py-2.5 text-right">Landed Cost</th>
                    <th className="px-6 py-2.5 text-right">Value at Risk</th>
                    <th className="px-6 py-2.5 text-center">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {expiryData.map((b: any) => (
                    <tr key={b.batchId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-semibold text-slate-900 dark:text-white">{b.brandName || b.medicineName}</td>
                      <td className="px-6 py-3 font-mono">{b.batchNumber}</td>
                      <td className="px-6 py-3 font-mono text-rose-600 font-bold">{formatDate(b.expiryDate)}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold">{b.quantityOnHand}</td>
                      <td className="px-6 py-3 text-right font-mono">{formatLKR(b.costPrice)}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-rose-600">{formatLKR(b.quantityOnHand * b.costPrice)}</td>
                      <td className="px-6 py-3 text-center">
                        <Badge variant={b.status === 'EXPIRED' ? 'danger' : b.status === 'CRITICAL' ? 'warning' : 'neutral'}>
                          {b.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 4: PURCHASE REPORTS */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'PURCHASES' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Total Procurement Volume</p>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {formatLKR(purchasesData?.summary?.totalSpend || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">GRN Deliveries Recorded</p>
              <h3 className="text-xl font-extrabold text-emerald-600 mt-1">
                {purchasesData?.summary?.totalPurchases || 0} Invoices
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Currency Standard</p>
              <h3 className="text-xl font-extrabold text-violet-600 mt-1">{ENV.DEFAULT_CURRENCY} ({ENV.CURRENCY_NAME})</h3>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Goods Received Notes (GRN) History</h4>
            </div>
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                  <tr>
                    <th className="px-6 py-3">PO/GRN Number</th>
                    <th className="px-6 py-3">Supplier Name</th>
                    <th className="px-6 py-3">Supplier Invoice</th>
                    <th className="px-6 py-3">Date Received</th>
                    <th className="px-6 py-3 text-right">Total Amount ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-6 py-3 text-right">Amount Paid</th>
                    <th className="px-6 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(purchasesData?.purchases || []).map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-900 dark:text-white">{p.purchaseNumber}</td>
                      <td className="px-6 py-3.5 font-semibold text-slate-800 dark:text-slate-200">{p.supplierName}</td>
                      <td className="px-6 py-3.5 font-mono text-slate-500">{p.supplierInvoiceNo || '-'}</td>
                      <td className="px-6 py-3.5 text-slate-500">{formatDate(p.receivedAt)}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold">{formatLKR(p.totalAmount)}</td>
                      <td className="px-6 py-3.5 text-right font-mono text-emerald-600 font-bold">{formatLKR(p.amountPaid)}</td>
                      <td className="px-6 py-3.5 text-center">
                        <Badge variant={p.status === 'RECEIVED' ? 'success' : 'neutral'}>{p.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 5: SALES RETURNS & PURCHASE RETURNS */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'RETURNS' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Customer Sales Returns</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {formatLKR(salesReturnsData?.summary?.totalRefundAmount || 0)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">{salesReturnsData?.summary?.totalReturns || 0} Returns processed</p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Supplier Purchase Returns</p>
              <h3 className="text-xl font-extrabold text-amber-500 mt-1">
                {formatLKR(purchaseReturnsData?.summary?.totalCreditNoteAmount || 0)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">{purchaseReturnsData?.summary?.totalReturns || 0} Debit notes</p>
            </div>
          </div>

          {/* Sales Returns Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Customer Sales Returns & Refunds</h4>
            </div>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                  <tr>
                    <th className="px-6 py-2.5">Return #</th>
                    <th className="px-6 py-2.5">Original Invoice</th>
                    <th className="px-6 py-2.5">Customer</th>
                    <th className="px-6 py-2.5 text-right">Refund Amount</th>
                    <th className="px-6 py-2.5">Reason</th>
                    <th className="px-6 py-2.5">Processed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(salesReturnsData?.returns || []).map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono font-bold text-rose-600">{r.returnNumber}</td>
                      <td className="px-6 py-3 font-mono">{r.invoiceNumber}</td>
                      <td className="px-6 py-3 font-medium">{r.customerName}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-rose-600">{formatLKR(r.refundTotal)}</td>
                      <td className="px-6 py-3 text-slate-500">{r.reason}</td>
                      <td className="px-6 py-3 text-slate-500">{r.processedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Purchase Returns Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Supplier Purchase Returns (Debits)</h4>
            </div>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                  <tr>
                    <th className="px-6 py-2.5">Debit Note #</th>
                    <th className="px-6 py-2.5">Supplier Name</th>
                    <th className="px-6 py-2.5">Date</th>
                    <th className="px-6 py-2.5 text-right">Credit Amount</th>
                    <th className="px-6 py-2.5">Dispatch Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(purchaseReturnsData?.returns || []).map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono font-bold text-rose-600">{r.returnNumber}</td>
                      <td className="px-6 py-3 font-semibold">{r.supplierName}</td>
                      <td className="px-6 py-3 text-slate-500">{formatDate(r.createdAt)}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-rose-600">{formatLKR(r.totalAmount)}</td>
                      <td className="px-6 py-3 text-slate-500">{r.notes || 'Damaged / Expired stock return'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 6: CUSTOMERS & SUPPLIERS REPORT */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'CUSTOMERS_SUPPLIERS' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Customer Receivables (Khata)</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {formatLKR(customersData?.summary?.totalOutstandingCredit || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Supplier Trade Payables</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {formatLKR(suppliersData?.summary?.totalOutstandingPayables || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Registered Customers</p>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {customersData?.summary?.totalCustomers || 0}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Registered Suppliers</p>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                {suppliersData?.summary?.totalSuppliers || 0}
              </h3>
            </div>
          </div>

          {/* Top Customers Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Top Spending Customers & Credit Ledger</h4>
            </div>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                  <tr>
                    <th className="px-6 py-2.5">Customer Name</th>
                    <th className="px-6 py-2.5">Phone</th>
                    <th className="px-6 py-2.5 text-right">Lifetime Spend</th>
                    <th className="px-6 py-2.5 text-right">Loyalty Points</th>
                    <th className="px-6 py-2.5 text-right">Outstanding Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(customersData?.topCustomers || []).map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-bold text-slate-900 dark:text-white">{c.name}</td>
                      <td className="px-6 py-3 font-mono text-slate-500">{c.phone}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-emerald-600">{formatLKR(c.totalSpend)}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-amber-500">{c.loyaltyPoints} pts</td>
                      <td className="px-6 py-3 text-right font-mono font-bold">
                        {c.outstandingBalance > 0 ? (
                          <span className="text-rose-600">{formatLKR(c.outstandingBalance)}</span>
                        ) : (
                          <span className="text-slate-400">{formatLKR(0)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 7: CASH FLOW & PAYMENT METHODS */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'CASH_PAYMENTS' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Cash Inflows</p>
              <h3 className="text-xl font-extrabold text-emerald-600 mt-1">
                {formatLKR(cashFlowData?.summary?.cashInflows || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Cash Outflows (Expenses & Refunds)</p>
              <h3 className="text-xl font-extrabold text-rose-600 mt-1">
                {formatLKR(cashFlowData?.summary?.totalOutflows || 0)}
              </h3>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase">Net Cash Balance</p>
              <h3 className="text-xl font-extrabold text-violet-600 mt-1">
                {formatLKR(cashFlowData?.summary?.netCashPosition || 0)}
              </h3>
            </div>
          </div>

          {/* Payment Methods Breakdown */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Payment Method & Tender Distribution</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-3">Tender Method</th>
                    <th className="px-6 py-3 text-center">Transaction Count</th>
                    <th className="px-6 py-3 text-right">Total Amount ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-6 py-3 text-right">Revenue Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(paymentsData?.breakdown || []).map((row: any) => (
                    <tr key={row.method} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-white">{row.method}</td>
                      <td className="px-6 py-3.5 text-center font-mono">{row.count}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">{formatLKR(row.totalAmount)}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-emerald-600">{row.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 8: BEST/SLOW MOVING MEDICINES & STAFF PERFORMANCE */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'PERFORMANCE_MOVEMENT' && (
        <div className="space-y-6">
          {/* Best Selling vs Slow Moving */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Best Selling */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <Flame className="w-4 h-4 text-emerald-600" />
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">Best Selling Fast-Moving Medicines</h4>
              </div>
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                    <tr>
                      <th className="p-3">Medicine</th>
                      <th className="p-3 text-right">Units Sold</th>
                      <th className="p-3 text-right">Revenue ({ENV.DEFAULT_CURRENCY})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(movementData?.bestSelling || []).slice(0, 10).map((m: any) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white">{m.brandName} ({m.name})</td>
                        <td className="p-3 text-right font-mono font-bold text-emerald-600">{m.unitsSold}</td>
                        <td className="p-3 text-right font-mono font-bold">{formatLKR(m.salesRevenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Slow Moving / Dead Stock */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">Slow Moving & Dead Stock Items</h4>
              </div>
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase sticky top-0">
                    <tr>
                      <th className="p-3">Medicine</th>
                      <th className="p-3 text-right">QOH</th>
                      <th className="p-3 text-right">Tied Capital</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(movementData?.slowMoving || []).slice(0, 10).map((m: any) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="p-3 font-semibold text-slate-900 dark:text-white">{m.brandName} ({m.name})</td>
                        <td className="p-3 text-right font-mono font-bold text-amber-600">{m.currentStock}</td>
                        <td className="p-3 text-right font-mono font-bold text-rose-600">{formatLKR(m.valuationAtCost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Staff Performance Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Staff & Cashier Sales Performance</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-3">Cashier / Staff Member</th>
                    <th className="px-6 py-3 text-center">Invoices Billed</th>
                    <th className="px-6 py-3 text-right">Total Revenue Generated</th>
                    <th className="px-6 py-3 text-right">Discounts Given</th>
                    <th className="px-6 py-3 text-right">Average Bill Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(staffData?.staff || []).map((st: any) => (
                    <tr key={st.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-white">{st.fullName}</td>
                      <td className="px-6 py-3.5 text-center font-mono font-bold">{st.invoicesCount}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-emerald-600">{formatLKR(st.totalRevenue)}</td>
                      <td className="px-6 py-3.5 text-right font-mono text-rose-600">{formatLKR(st.totalDiscounts)}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold">{formatLKR(st.avgInvoiceValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 9: NMRA CONTROLLED DRUG REGISTER */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'CONTROLLED' && (
        <div className="space-y-6">
          <div className="p-4 bg-sky-50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800 rounded-2xl">
            <h3 className="font-bold text-sm text-sky-900 dark:text-sky-200">
              NMRA Controlled & Schedule II/III Dangerous Drug Audit Register
            </h3>
            <p className="text-xs text-sky-700 dark:text-sky-400">
              Official regulatory compliance record of dispensing narcotics, sedatives, and restricted antibiotics with prescribing doctor SLMC registration.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b">
                  <tr>
                    <th className="px-6 py-3">Invoice #</th>
                    <th className="px-6 py-3">Dispensed At</th>
                    <th className="px-6 py-3">Medicine & Brand</th>
                    <th className="px-6 py-3">Batch #</th>
                    <th className="px-6 py-3 text-right">Qty</th>
                    <th className="px-6 py-3">Patient Name</th>
                    <th className="px-6 py-3">Prescribing Doctor & SLMC #</th>
                    <th className="px-6 py-3">Dispensing Cashier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {controlledDrugsData.map((row: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono font-bold text-slate-900 dark:text-white">{row.invoiceNumber}</td>
                      <td className="px-6 py-3 text-slate-500">{formatDate(row.dispensedAt)}</td>
                      <td className="px-6 py-3 font-semibold text-slate-900 dark:text-white">
                        {row.brandName} <span className="text-slate-400">({row.medicineName})</span>
                      </td>
                      <td className="px-6 py-3 font-mono text-slate-600 dark:text-slate-300">{row.batchNumber}</td>
                      <td className="px-6 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">{row.quantityDispensed}</td>
                      <td className="px-6 py-3">{row.patientName}</td>
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{row.doctorName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{row.doctorSlmcNo}</div>
                      </td>
                      <td className="px-6 py-3 text-slate-500">{row.cashier}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Record Expense Modal */}
      <Modal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        title="Record Operating Expense"
        maxWidth="md"
      >
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Expense Category *
            </label>
            <select
              required
              value={expenseCategoryId}
              onChange={(e) => setExpenseCategoryId(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">-- Choose Category --</option>
              {expenseCategories.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label={`Amount (${ENV.DEFAULT_CURRENCY}) *`}
              type="number"
              step="0.01"
              required
              placeholder="0.00"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
            />
            <Input
              label="Expense Date *"
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>

          <Input
            label="Description / Purpose *"
            required
            placeholder="e.g. CEB Electricity Bill for October 2026"
            value={expenseDescription}
            onChange={(e) => setExpenseDescription(e.target.value)}
          />

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" type="button" onClick={() => setIsExpenseModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmittingExpense}>
              {isSubmittingExpense ? 'Recording...' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
