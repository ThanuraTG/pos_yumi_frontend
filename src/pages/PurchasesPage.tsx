import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Truck,
  Plus,
  DollarSign,
  Building,
  FileText,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Printer,
  Search,
  Filter,
  Calendar,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDate } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { ENV } from '../config/env';
import { Modal } from '../components/common/Modal';

// Modals
import { ReceiveGrnModal } from '../components/purchases/ReceiveGrnModal';
import { CreatePoModal } from '../components/purchases/CreatePoModal';
import { toast } from '../stores/useToastStore';
import { confirmModal } from '../stores/useConfirmStore';
import { PurchasePaymentModal } from '../components/purchases/PurchasePaymentModal';
import { PurchaseReturnModal } from '../components/purchases/PurchaseReturnModal';
import { PrintGrnSheetModal } from '../components/purchases/PrintGrnSheetModal';

export const PurchasesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'GRN' | 'ORDERS' | 'RETURNS' | 'SUPPLIERS'>('GRN');

  // Modal open states
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [draftToResume, setDraftToResume] = useState<any>(null);
  const [grnDraftToResume, setGrnDraftToResume] = useState<any>(null);

  // Specific selected item modals
  const [selectedPoForGrn, setSelectedPoForGrn] = useState<string | undefined>(undefined);
  const [invoiceToPay, setInvoiceToPay] = useState<any>(null);
  const [printingPurchase, setPrintingPurchase] = useState<any>(null);

  // Supplier modal states
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTerms, setSupTerms] = useState('30 Days Credit');
  const [supCreditLimit, setSupCreditLimit] = useState('500000');

  // Supplier Ledger Payment modal state
  const [paymentSupplier, setPaymentSupplier] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'CHEQUE' | 'BANK_TRANSFER'>('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');

  // Search & Filters
  const [grnSearch, setGrnSearch] = useState('');
  const [grnStatusFilter, setGrnStatusFilter] = useState('ALL');
  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('ALL');
  const [supplierSearch, setSupplierSearch] = useState('');

  // 1. Load Suppliers
  const { data: suppliersData, refetch: refetchSuppliers } = useQuery({
    queryKey: ['suppliers-list'],
    queryFn: async () => (await apiClient.get('/suppliers')) || []
  });
  const suppliers: any[] = Array.isArray(suppliersData)
    ? suppliersData
    : suppliersData?.items || [];

  // 2. Load Purchases (GRNs & POs)
  const { data: purchasesData, isLoading: grnLoading, refetch: refetchPurchases } = useQuery({
    queryKey: ['purchases-history'],
    queryFn: async () => await apiClient.get('/purchases?limit=500')
  });
  const purchases: any[] = purchasesData?.items || (Array.isArray(purchasesData) ? purchasesData : []);

  // 2b. Load PO Drafts
  const { data: draftsData, refetch: refetchDrafts } = useQuery({
    queryKey: ['purchases-drafts'],
    queryFn: async () => await apiClient.get('/purchases/orders/drafts')
  });
  const drafts: any[] = Array.isArray(draftsData) ? draftsData : (draftsData?.items || []);

  // 2c. Load GRN Drafts
  const { data: grnDraftsData, refetch: refetchGrnDrafts } = useQuery({
    queryKey: ['purchases-grn-drafts'],
    queryFn: async () => await apiClient.get('/purchases/grn/drafts')
  });
  const grnDrafts: any[] = Array.isArray(grnDraftsData) ? grnDraftsData : (grnDraftsData?.items || []);

  // 3. Load Purchase Returns
  const { data: returnsData, isLoading: returnsLoading, refetch: refetchReturns } = useQuery({
    queryKey: ['purchase-returns-history'],
    queryFn: async () => await apiClient.get('/purchases/returns')
  });
  const returns: any[] = Array.isArray(returnsData) ? returnsData : (returnsData?.items || []);

  // 4. Load Medicines for modals
  const { data: medicinesData, refetch: refetchMedicines } = useQuery({
    queryKey: ['medicines-for-grn'],
    queryFn: async () => await apiClient.get('/medicines?limit=1000')
  });
  const medicines: any[] = medicinesData?.items || (Array.isArray(medicinesData) ? medicinesData : []);

  // Strict separation of Purchase Orders (PO) vs Goods Received Notes (GRN)
  const isPoRecord = (p: any) => {
    const num = (p.purchaseNumber || '').toUpperCase();
    if (num.startsWith('PO')) return true;
    if (num.startsWith('GRN')) return false;
    return p.status === 'ORDERED' || p.status === 'DRAFT';
  };

  const isGrnRecord = (p: any) => {
    const num = (p.purchaseNumber || '').toUpperCase();
    if (num.startsWith('GRN')) return true;
    if (num.startsWith('PO')) return false;
    return p.status === 'RECEIVED' || p.status === 'PARTIALLY_RECEIVED';
  };

  const purchaseOrders = purchases.filter(isPoRecord);
  const grnRecords = purchases.filter(isGrnRecord);

  // Filtered GRNs (Exclusively Goods Received Notes)
  const filteredGrns = grnRecords.filter((g) => {
    const matchesSearch =
      !grnSearch ||
      g.purchaseNumber?.toLowerCase().includes(grnSearch.toLowerCase()) ||
      g.supplierInvoiceNo?.toLowerCase().includes(grnSearch.toLowerCase()) ||
      g.invoiceReference?.toLowerCase().includes(grnSearch.toLowerCase()) ||
      g.supplier?.name?.toLowerCase().includes(grnSearch.toLowerCase());

    const matchesStatus =
      grnStatusFilter === 'ALL' || g.status === grnStatusFilter;

    return matchesSearch && matchesStatus;
  });

  // Filtered POs (Exclusively Purchase Orders)
  const filteredPos = purchaseOrders.filter((p) => {
    const matchesSearch =
      !poSearch ||
      p.purchaseNumber?.toLowerCase().includes(poSearch.toLowerCase()) ||
      p.supplier?.name?.toLowerCase().includes(poSearch.toLowerCase());

    const matchesStatus =
      poStatusFilter === 'ALL' || p.status === poStatusFilter;

    return matchesSearch && matchesStatus;
  });

  // Filtered Suppliers
  const filteredSuppliers = suppliers.filter((s) => {
    if (!supplierSearch) return true;
    const term = supplierSearch.toLowerCase();
    return (
      s.name?.toLowerCase().includes(term) ||
      s.contactPerson?.toLowerCase().includes(term) ||
      s.phone?.includes(term)
    );
  });

  // Total Metrics
  const totalPayable = suppliers.reduce((acc: number, s: any) => acc + Number(s.currentBalance || 0), 0);
  const totalReturnsSum = returns.reduce((acc: number, r: any) => acc + Number(r.totalAmount || 0), 0);
  const activePoCount = purchases.filter((p) => p.status === 'ORDERED').length;

  // Handlers for PO Approval & Workflow
  const handleApprovePo = async (poId: string, poNum: string) => {
    const confirmed = await confirmModal({
      title: 'Approve Purchase Order',
      message: `Are you sure you want to approve Purchase Order ${poNum}?\nThis will mark the purchase order as approved and ready for GRN receipt.`,
      confirmText: 'Approve PO',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (!confirmed) return;
    try {
      await apiClient.patch(`/purchases/${poId}/approve`);
      toast.success(`Purchase Order ${poNum} approved!`);
      refetchPurchases();
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve Purchase Order');
    }
  };

  const handleCancelPo = async (poId: string, poNum: string) => {
    const confirmed = await confirmModal({
      title: 'Cancel Purchase Order',
      message: `Are you sure you want to cancel Purchase Order ${poNum}?\nThis action cannot be undone.`,
      confirmText: 'Yes, Cancel PO',
      cancelText: 'Keep PO',
      type: 'danger'
    });
    if (!confirmed) return;
    try {
      await apiClient.patch(`/purchases/${poId}/cancel`, { reason: 'User requested cancellation' });
      toast.success(`Purchase Order ${poNum} has been cancelled.`);
      refetchPurchases();
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel Purchase Order');
    }
  };

  const handleOpenGrnForPo = (poId: string) => {
    setSelectedPoForGrn(poId);
    setIsGrnModalOpen(true);
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName || !supPhone) {
      toast.warning('Supplier name and phone are required');
      return;
    }
    try {
      await apiClient.post('/suppliers', {
        name: supName,
        contactPerson: supContact,
        phone: supPhone,
        paymentTerms: supTerms,
        creditLimit: parseFloat(supCreditLimit) || 0
      });
      setIsSupplierModalOpen(false);
      setSupName('');
      setSupContact('');
      setSupPhone('');
      refetchSuppliers();
      toast.success('Supplier registered successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create supplier');
    }
  };

  const handleRecordLedgerPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentSupplier || !payAmount) return;
    try {
      await apiClient.post(`/suppliers/${paymentSupplier.id}/payments`, {
        amount: parseFloat(payAmount),
        paymentMethod: payMethod,
        paymentReference: payRef
      });
      setPaymentSupplier(null);
      setPayAmount('');
      setPayRef('');
      refetchSuppliers();
      toast.success('Supplier payment recorded successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to record supplier payment');
    }
  };

  const handleOpenNewPo = () => {
    setDraftToResume(null);
    setIsPoModalOpen(true);
  };

  const handleResumeDraft = async (draftOrPo: any) => {
    try {
      const fullDraft: any = await apiClient.get(`/purchases/orders/drafts/${draftOrPo.id}`);
      setDraftToResume(fullDraft);
      setIsPoModalOpen(true);
    } catch (e) {
      setDraftToResume(draftOrPo);
      setIsPoModalOpen(true);
    }
  };

  const handleDeleteDraft = async (draftId: string, poNum: string) => {
    const confirmed = await confirmModal({
      title: 'Delete PO Draft',
      message: `Are you sure you want to delete draft "${poNum}"?\nThis cannot be undone.`,
      confirmText: 'Delete Draft',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (!confirmed) return;
    try {
      await apiClient.delete(`/purchases/orders/drafts/${draftId}`);
      toast.success(`Draft ${poNum} deleted successfully`);
      refetchDrafts();
      refetchPurchases();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete draft');
    }
  };

  const handleOpenNewGrn = (poId?: string) => {
    setGrnDraftToResume(null);
    setSelectedPoForGrn(poId);
    setIsGrnModalOpen(true);
  };

  const handleResumeGrnDraft = async (draftOrGrn: any) => {
    try {
      const fullDraft: any = await apiClient.get(`/purchases/grn/drafts/${draftOrGrn.id}`);
      setGrnDraftToResume(fullDraft);
      setIsGrnModalOpen(true);
    } catch (e) {
      setGrnDraftToResume(draftOrGrn);
      setIsGrnModalOpen(true);
    }
  };

  const handleDeleteGrnDraft = async (draftId: string, grnNum: string) => {
    const confirmed = await confirmModal({
      title: 'Delete GRN Draft',
      message: `Are you sure you want to delete GRN draft "${grnNum}"?\nThis cannot be undone.`,
      confirmText: 'Delete GRN Draft',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (!confirmed) return;
    try {
      await apiClient.delete(`/purchases/grn/drafts/${draftId}`);
      toast.success(`GRN draft ${grnNum} deleted successfully`);
      refetchGrnDrafts();
      refetchPurchases();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete GRN draft');
    }
  };

  const refreshAll = () => {
    refetchPurchases();
    refetchDrafts();
    refetchGrnDrafts();
    refetchSuppliers();
    refetchReturns();
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-7 h-7 text-emerald-600" />
            <span>Procurement & Purchase Management</span>
          </h2>
          <p className="text-xs text-slate-500">
            Create purchase orders, receive multi-medicine GRNs with batch & expiry tracking, manage supplier payables, discounts, and purchase returns
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setIsSupplierModalOpen(true)} className="gap-1.5 text-xs">
            <Building className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <span>New Supplier</span>
          </Button>
          <Button variant="secondary" onClick={() => setIsReturnModalOpen(true)} className="gap-1.5 text-xs text-rose-600 hover:text-rose-700">
            <RotateCcw className="w-4 h-4" />
            <span>Return to Supplier</span>
          </Button>
          <Button variant="secondary" onClick={handleOpenNewPo} className="gap-1.5 text-xs">
            <FileText className="w-4 h-4 text-emerald-600" />
            <span>Create Purchase Order</span>
          </Button>
          <Button
            onClick={() => handleOpenNewGrn()}
            className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Truck className="w-4 h-4" />
            <span>Receive Goods (GRN)</span>
          </Button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Registered Suppliers</p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{suppliers.length}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Active drug distributors</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Outstanding Payables</p>
          <p className="text-xl font-black text-rose-600 mt-1">{formatLKR(totalPayable)}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Supplier credit ledger</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">GRNs Recorded</p>
          <p className="text-xl font-black text-emerald-600 mt-1">{grnRecords.length}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Inward stock intakes</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Active Purchase Orders</p>
          <p className="text-xl font-black text-amber-500 mt-1">{activePoCount}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Pending delivery</p>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm col-span-2 sm:col-span-1">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Purchase Returns</p>
          <p className="text-xl font-black text-rose-500 mt-1">{returns.length}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">{formatLKR(totalReturnsSum)} returned</p>
        </div>
      </div>

      {/* Incomplete Draft Purchase Orders Alert Banner */}
      {drafts.length > 0 && (
        <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 dark:bg-amber-900/60 rounded-xl text-amber-700 dark:text-amber-400 shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Incomplete Draft Purchase Order{drafts.length > 1 ? 's' : ''} Detected
                </h4>
                <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 rounded-full">
                  {drafts.length} {drafts.length === 1 ? 'Draft' : 'Drafts'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                You have unfinished Purchase Order drafts saved. Continue where you left off or resume your draft now.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setActiveTab('ORDERS');
                setPoStatusFilter('DRAFT');
              }}
              className="text-xs border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40"
            >
              View Drafts
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleResumeDraft(drafts[0])}
              className="gap-1.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Resume Latest Draft</span>
            </Button>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('GRN')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'GRN'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          <span>Goods Received Notes (GRN)</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {grnRecords.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('ORDERS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'ORDERS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Purchase Orders (PO) & Workflow</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {purchaseOrders.length}
          </span>
          {activePoCount > 0 && (
            <span
              className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400 text-slate-900 font-bold font-mono"
              title={`${activePoCount} Active/Ordered POs awaiting delivery`}
            >
              {activePoCount} active
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('RETURNS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'RETURNS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Purchase Returns & Debits</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {returns.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('SUPPLIERS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'SUPPLIERS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          <span>Suppliers Directory & Ledger</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {suppliers.length}
          </span>
        </button>
      </div>

      {/* TAB 1: GRN Content */}
      {activeTab === 'GRN' && (
        <div className="space-y-4">
          {/* Incomplete Draft GRN Alert Banner */}
          {grnDrafts.length > 0 && (
            <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 dark:bg-amber-900/60 rounded-xl text-amber-700 dark:text-amber-400 shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Incomplete Goods Received (GRN) Draft{grnDrafts.length > 1 ? 's' : ''} Detected
                    </h4>
                    <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 rounded-full">
                      {grnDrafts.length} {grnDrafts.length === 1 ? 'Draft' : 'Drafts'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    You have unfinished Goods Received invoice entries saved. Continue where you left off or resume your draft now.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setGrnStatusFilter('DRAFT')}
                  className="text-xs border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                >
                  View Drafts
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleResumeGrnDraft(grnDrafts[0])}
                  className="gap-1.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Resume Latest GRN Draft</span>
                </Button>
              </div>
            </div>
          )}

          {/* GRN Filters */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search GRN #, Supplier invoice ref, Supplier..."
                value={grnSearch}
                onChange={(e) => setGrnSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-slate-400">Status:</span>
              <select
                value={grnStatusFilter}
                onChange={(e) => setGrnStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              >
                <option value="ALL">All GRN Statuses</option>
                <option value="RECEIVED">Fully Received</option>
                <option value="PARTIALLY_RECEIVED">Partially Received</option>
                <option value="DRAFT">Draft</option>
              </select>

              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenNewGrn()}
                className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Receive Goods</span>
              </Button>
            </div>
          </div>

          {/* GRN Records Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">GRN Number</th>
                    <th className="px-5 py-3.5">Supplier Name</th>
                    <th className="px-5 py-3.5">Supplier Inv Ref</th>
                    <th className="px-5 py-3.5">Date Received</th>
                    <th className="px-5 py-3.5 text-right">Net Total ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-5 py-3.5 text-right">Paid ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-5 py-3.5 text-right">Balance Due</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {grnLoading ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                        Loading procurement invoices...
                      </td>
                    </tr>
                  ) : filteredGrns.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                        No Goods Received Notes found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredGrns.map((p: any) => {
                      const net = Number(p.totalAmount || 0);
                      const paid = Number(p.amountPaid || 0);
                      const bal = Math.max(0, net - paid);

                      return (
                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-5 py-4 font-mono font-bold text-slate-900 dark:text-white">
                            {p.purchaseNumber}
                            {p.items?.length > 0 && (
                              <span className="block text-[10px] font-normal text-slate-400">
                                {p.items.length} Medicines
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {p.supplier?.name || 'Unknown Supplier'}
                            </div>
                            <div className="text-[10px] text-slate-400">{p.supplier?.phone || ''}</div>
                          </td>
                          <td className="px-5 py-4 font-mono text-slate-600 dark:text-slate-400">
                            {p.supplierInvoiceNo || p.invoiceReference || 'N/A'}
                          </td>
                          <td className="px-5 py-4 text-slate-500">
                            {formatDate(p.receivedAt || p.createdAt)}
                          </td>
                          <td className="px-5 py-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatLKR(net)}
                          </td>
                          <td className="px-5 py-4 text-right font-mono font-bold text-emerald-600">
                            {formatLKR(paid)}
                          </td>
                          <td className="px-5 py-4 text-right font-mono font-bold">
                            {bal > 0 ? (
                              <span className="text-rose-600">{formatLKR(bal)}</span>
                            ) : (
                              <span className="text-slate-400">Paid In Full</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <Badge
                              variant={
                                p.status === 'RECEIVED'
                                  ? 'success'
                                  : p.status === 'CANCELLED'
                                  ? 'danger'
                                  : p.status === 'DRAFT'
                                  ? 'neutral'
                                  : 'warning'
                              }
                            >
                              {p.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Workflow: Resume GRN Draft */}
                              {p.status === 'DRAFT' && (
                                <>
                                  <button
                                    onClick={() => handleResumeGrnDraft(p)}
                                    className="px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg flex items-center gap-1 border border-amber-200 dark:border-amber-800 transition-colors shadow-xs"
                                    title="Resume / Continue this GRN Draft"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Resume</span>
                                  </button>

                                  <button
                                    onClick={() => handleDeleteGrnDraft(p.id, p.purchaseNumber)}
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                    title="Delete GRN Draft"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}

                              {p.status !== 'DRAFT' && bal > 0 && (
                                <button
                                  onClick={() => setInvoiceToPay(p)}
                                  className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 rounded-lg transition-colors flex items-center gap-1"
                                  title="Pay Invoice Balance"
                                >
                                  <DollarSign className="w-3.5 h-3.5" />
                                  <span>Pay</span>
                                </button>
                              )}
                              {p.status !== 'DRAFT' && (
                                <button
                                  onClick={() => setPrintingPurchase(p)}
                                  className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  title="Print GRN Sheet"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Purchase Orders & Workflow Content */}
      {activeTab === 'ORDERS' && (
        <div className="space-y-4">
          {/* PO Filters */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search PO #, Supplier..."
                value={poSearch}
                onChange={(e) => setPoSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-slate-400">Status:</span>
              <select
                value={poStatusFilter}
                onChange={(e) => setPoStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              >
                <option value="ALL">All Purchase Orders</option>
                <option value="ORDERED">Ordered / Active</option>
                <option value="DRAFT">Draft</option>
                <option value="RECEIVED">Received</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenNewPo}
                className="gap-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create PO</span>
              </Button>
            </div>
          </div>

          {/* PO Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">PO Number</th>
                    <th className="px-5 py-3.5">Supplier Name</th>
                    <th className="px-5 py-3.5">Order Date</th>
                    <th className="px-5 py-3.5">Expected Delivery</th>
                    <th className="px-5 py-3.5 text-center">Items Count</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {grnLoading ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                        Loading purchase orders...
                      </td>
                    </tr>
                  ) : filteredPos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                        No purchase orders found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredPos.map((po: any) => {
                      const isOrdered = po.status === 'ORDERED';
                      const isDraft = po.status === 'DRAFT';
                      const isReceived = po.status === 'RECEIVED';
                      const isCancelled = po.status === 'CANCELLED';

                      return (
                        <tr key={po.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-5 py-4 font-mono font-bold text-slate-900 dark:text-white">
                            {po.purchaseNumber}
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {po.supplier?.name}
                            </div>
                            <div className="text-[10px] text-slate-400">{po.supplier?.phone || ''}</div>
                          </td>
                          <td className="px-5 py-4 text-slate-500">{formatDate(po.createdAt)}</td>
                          <td className="px-5 py-4 text-slate-500 font-medium">
                            {po.expectedDeliveryDate ? formatDate(po.expectedDeliveryDate) : 'Not specified'}
                          </td>
                          <td className="px-5 py-4 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                            {po.items?.length || 0}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <Badge
                              variant={
                                isReceived
                                  ? 'success'
                                  : isCancelled
                                  ? 'danger'
                                  : isOrdered
                                  ? 'warning'
                                  : 'neutral'
                              }
                            >
                              {po.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Workflow: Resume Draft */}
                              {isDraft && (
                                <button
                                  onClick={() => handleResumeDraft(po)}
                                  className="px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg flex items-center gap-1 border border-amber-200 dark:border-amber-800 transition-colors shadow-xs"
                                  title="Resume / Continue this Draft Purchase Order"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Resume</span>
                                </button>
                              )}

                              {/* Workflow: Delete Draft */}
                              {isDraft && (
                                <button
                                  onClick={() => handleDeleteDraft(po.id, po.purchaseNumber)}
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                  title="Delete Draft PO"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}

                              {/* Workflow: Approve PO */}
                              {isDraft && (
                                <button
                                  onClick={() => handleApprovePo(po.id, po.purchaseNumber)}
                                  className="px-2 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 rounded-lg flex items-center gap-1"
                                  title="Approve Purchase Order"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Approve</span>
                                </button>
                              )}

                              {/* Workflow: Receive Goods Intake */}
                              {isOrdered && (
                                <button
                                  onClick={() => handleOpenGrnForPo(po.id)}
                                  className="px-2.5 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-1 shadow-sm"
                                  title="Receive Goods against this PO"
                                >
                                  <Truck className="w-3.5 h-3.5" />
                                  <span>Receive GRN</span>
                                </button>
                              )}

                              {/* Workflow: Cancel PO */}
                              {(isOrdered || isDraft) && (
                                <button
                                  onClick={() => handleCancelPo(po.id, po.purchaseNumber)}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                                  title="Cancel PO"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              )}

                              {/* Print PO */}
                              <button
                                onClick={() => setPrintingPurchase(po)}
                                className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                title="Print Purchase Order"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Purchase Returns Content */}
      {activeTab === 'RETURNS' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Supplier Return Debit / Credit Notes
              </h3>
              <p className="text-[11px] text-slate-400">
                Track damaged stock, near-expiry returns, recalls, and automatic inventory deductions
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setIsReturnModalOpen(true)}
              className="gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Return to Supplier</span>
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">Return #</th>
                    <th className="px-5 py-3.5">Supplier</th>
                    <th className="px-5 py-3.5">Return Date</th>
                    <th className="px-5 py-3.5 text-center">Items Returned</th>
                    <th className="px-5 py-3.5 text-right">Total Credit Note ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-5 py-3.5">Reason / Dispatch Notes</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {returnsLoading ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                        Loading return history...
                      </td>
                    </tr>
                  ) : returns.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                        No purchase returns recorded. Click "New Return to Supplier" to dispatch damaged or short-expiry stock.
                      </td>
                    </tr>
                  ) : (
                    returns.map((ret: any) => (
                      <tr key={ret.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-5 py-4 font-mono font-bold text-rose-600">
                          {ret.returnNumber}
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-200">
                          {ret.supplier?.name || 'N/A'}
                        </td>
                        <td className="px-5 py-4 text-slate-500">{formatDate(ret.createdAt)}</td>
                        <td className="px-5 py-4 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                          {ret.items?.length || 0} Batches
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-bold text-rose-600">
                          {formatLKR(ret.totalAmount)}
                        </td>
                        <td className="px-5 py-4 text-slate-500 max-w-xs truncate">
                          {ret.notes || 'Damaged / Short-expiry dispatch'}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Badge variant="success">CREDITED</Badge>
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

      {/* TAB 4: Suppliers Directory & Ledger Content */}
      {activeTab === 'SUPPLIERS' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search supplier name, contact, phone..."
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsSupplierModalOpen(true)}
              className="gap-1.5 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Supplier</span>
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3.5">Supplier Name</th>
                    <th className="px-6 py-3.5">Contact Person & Phone</th>
                    <th className="px-6 py-3.5">Payment Terms</th>
                    <th className="px-6 py-3.5 text-right">Credit Limit</th>
                    <th className="px-6 py-3.5 text-right">Outstanding Balance</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSuppliers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                        No suppliers found matching your query.
                      </td>
                    </tr>
                  ) : (
                    filteredSuppliers.map((s: any) => (
                      <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">{s.name}</td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {s.contactPerson || 'N/A'}
                          </div>
                          <div className="text-slate-400 font-mono text-xs">{s.phone}</div>
                        </td>
                        <td className="px-6 py-4 text-slate-500">{s.paymentTerms || 'Standard'}</td>
                        <td className="px-6 py-4 text-right font-mono text-slate-500">
                          {formatLKR(s.creditLimit)}
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-bold">
                          <span
                            className={
                              Number(s.currentBalance) > 0
                                ? 'text-rose-600'
                                : 'text-slate-700 dark:text-slate-300'
                            }
                          >
                            {formatLKR(s.currentBalance)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setPaymentSupplier(s)}
                            className="gap-1.5"
                          >
                            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Pay Supplier</span>
                          </Button>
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

      {/* MODAL 1: Receive Goods (GRN) */}
      <ReceiveGrnModal
        isOpen={isGrnModalOpen}
        onClose={() => {
          setIsGrnModalOpen(false);
          setGrnDraftToResume(null);
          setSelectedPoForGrn(undefined);
        }}
        suppliers={suppliers}
        medicines={medicines}
        purchaseOrders={purchaseOrders}
        initialPoId={selectedPoForGrn}
        draftToResume={grnDraftToResume}
        onDraftSaved={() => {
          refetchGrnDrafts();
          refetchPurchases();
        }}
        onSuccess={() => {
          refetchGrnDrafts();
          refreshAll();
        }}
        onMedicineCreated={() => {
          refetchMedicines();
        }}
      />

      {/* MODAL 2: Create Purchase Order (PO) */}
      <CreatePoModal
        isOpen={isPoModalOpen}
        onClose={() => {
          setIsPoModalOpen(false);
          setDraftToResume(null);
        }}
        suppliers={suppliers}
        medicines={medicines}
        draftToResume={draftToResume}
        onDraftSaved={() => {
          refetchDrafts();
          refetchPurchases();
        }}
        onSuccess={() => {
          refetchDrafts();
          refreshAll();
        }}
        onMedicineCreated={() => {
          refetchMedicines();
        }}
      />

      {/* MODAL 3: Purchase Invoice Settlement / Partial Payment */}
      <PurchasePaymentModal
        isOpen={!!invoiceToPay}
        onClose={() => setInvoiceToPay(null)}
        purchase={invoiceToPay}
        onSuccess={refreshAll}
      />

      {/* MODAL 4: Return Goods to Supplier */}
      <PurchaseReturnModal
        isOpen={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
        suppliers={suppliers}
        onSuccess={refreshAll}
      />

      {/* MODAL 5: Print Document Preview (GRN or PO) */}
      <PrintGrnSheetModal
        isOpen={!!printingPurchase}
        onClose={() => setPrintingPurchase(null)}
        purchase={printingPurchase}
      />

      {/* MODAL 6: Register Supplier Modal */}
      <Modal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        title="Register Drug Supplier / Distributor"
        maxWidth="md"
      >
        <form onSubmit={handleCreateSupplier} className="space-y-4">
          <Input
            label="Supplier Company Name *"
            required
            placeholder="e.g. Hemas Pharmaceuticals PLC"
            value={supName}
            onChange={(e) => setSupName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Contact Person"
              placeholder="e.g. Mr. Samantha"
              value={supContact}
              onChange={(e) => setSupContact(e.target.value)}
            />
            <Input
              label="Contact Phone *"
              required
              placeholder="e.g. 0112445566"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Payment Terms"
              placeholder="e.g. 30 Days Credit"
              value={supTerms}
              onChange={(e) => setSupTerms(e.target.value)}
            />
            <Input
              label={`Credit Limit (${ENV.DEFAULT_CURRENCY})`}
              type="number"
              placeholder="500000"
              value={supCreditLimit}
              onChange={(e) => setSupCreditLimit(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" type="button" onClick={() => setIsSupplierModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Supplier
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 7: Record Supplier Ledger Payment */}
      {paymentSupplier && (
        <Modal
          isOpen={!!paymentSupplier}
          onClose={() => setPaymentSupplier(null)}
          title={`Pay Supplier Ledger: ${paymentSupplier.name}`}
          maxWidth="md"
        >
          <form onSubmit={handleRecordLedgerPayment} className="space-y-4">
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs space-y-1">
              <p className="text-slate-400">Current Outstanding Balance:</p>
              <p className="text-lg font-bold text-rose-600">{formatLKR(paymentSupplier.currentBalance)}</p>
            </div>

            <Input
              label={`Payment Amount (${ENV.DEFAULT_CURRENCY}) *`}
              type="number"
              step="0.01"
              required
              placeholder="0.00"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Method *
              </label>
              <select
                value={payMethod}
                onChange={(e: any) => setPayMethod(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </select>
            </div>

            <Input
              label="Transaction / Cheque Reference"
              placeholder="e.g. BOC-TX-992140 or Cheque # 14920"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
            />

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button variant="secondary" type="button" onClick={() => setPaymentSupplier(null)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Submit Payment
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
