import React, { useState, useMemo, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Layers,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Search,
  Filter,
  History,
  CheckCircle2,
  Barcode,
  Printer,
  SlidersHorizontal,
  XCircle,
  ArrowRightLeft,
  RotateCcw,
  ClipboardCheck,
  FileSpreadsheet,
  RefreshCw,
  MapPin,
  Calendar,
  DollarSign,
  PackageCheck,
  TrendingDown,
  Trash2,
  Flame,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  Edit3,
  Warehouse,
  ThermometerSnowflake,
  Building2
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDate, formatDateTime } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { toast } from '../stores/useToastStore';
import { confirmModal } from '../stores/useConfirmStore';

import { AddBatchModal } from '../components/batches/AddBatchModal';
import { UpdateBatchStockModal } from '../components/batches/UpdateBatchStockModal';
import { StockTransferModal } from '../components/batches/StockTransferModal';
import { StockReturnModal } from '../components/batches/StockReturnModal';
import { PhysicalVerificationWorksheet } from '../components/batches/PhysicalVerificationWorksheet';
import { BatchStockReport } from '../components/batches/BatchStockReport';

export const BatchesPage: React.FC = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<
    'ALL' | 'EXPIRING' | 'VERIFICATION' | 'ADJUSTMENTS' | 'MOVEMENTS' | 'REPORTS'
  >(location.pathname.includes('expiry-watch') ? 'EXPIRING' : 'ALL');

  useEffect(() => {
    if (location.pathname.includes('expiry-watch')) {
      setActiveTab('EXPIRING');
    }
  }, [location.pathname]);
  const [expirySubFilter, setExpirySubFilter] = useState<'30' | '60' | '90' | 'EXPIRED'>('60');
  const [search, setSearch] = useState('');
  const [movementFilter, setMovementFilter] = useState<string>('ALL');
  const [isLowStockBannerOpen, setIsLowStockBannerOpen] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [stockModalBatch, setStockModalBatch] = useState<any>(null);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [transferModalBatch, setTransferModalBatch] = useState<any>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [returnModalBatch, setReturnModalBatch] = useState<any>(null);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [quarantineModalBatch, setQuarantineModalBatch] = useState<any>(null);
  const [quarantineReason, setQuarantineReason] = useState('');
  const [activeActionBatchId, setActiveActionBatchId] = useState<string | null>(null);

  // Stock Adjustment modal state
  const [isAdjModalOpen, setIsAdjModalOpen] = useState(false);
  const [adjBatchId, setAdjBatchId] = useState('');
  const [adjReason, setAdjReason] = useState('PHYSICAL_COUNT_VARIANCE');
  const [adjPhysicalQty, setAdjPhysicalQty] = useState('');
  const [adjNotes, setAdjNotes] = useState('');
  const [isSubmittingAdj, setIsSubmittingAdj] = useState(false);

  // Barcode Label Print modal state
  const [barcodeModalBatch, setBarcodeModalBatch] = useState<any>(null);

  // 1. Fetch Batches
  const {
    data: batches = [],
    isLoading: batchesLoading,
    isFetching: batchesFetching,
    refetch: refetchBatches
  } = useQuery({
    queryKey: ['batches-list', activeTab, expirySubFilter],
    queryFn: async () => {
      let url = '/batches';
      if (activeTab === 'EXPIRING') {
        if (expirySubFilter === 'EXPIRED') {
          url += '?status=EXPIRED';
        } else {
          url += `?expiringDays=${expirySubFilter}`;
        }
      }
      return (await apiClient.get(url)) || [];
    }
  });

  // Overall batches for pharmacy-wide inventory KPIs
  const { data: allBatches = [], refetch: refetchAllBatches } = useQuery({
    queryKey: ['batches-all'],
    queryFn: async () => (await apiClient.get('/batches')) || []
  });

  // 2. Fetch Medicines Catalog (for dropdowns & reorder thresholds)
  const { data: medicinesData } = useQuery({
    queryKey: ['medicines-for-batches'],
    queryFn: async () => await apiClient.get('/medicines?limit=250')
  });
  const medicines = medicinesData?.items || [];

  // 3. Fetch Stock Movement Ledger
  const {
    data: movementsData,
    isLoading: movementsLoading,
    refetch: refetchMovements
  } = useQuery({
    queryKey: ['movements-list', movementFilter],
    queryFn: async () => {
      let url = '/inventory/movements?limit=100';
      if (movementFilter !== 'ALL') {
        url += `&movementType=${movementFilter}`;
      }
      return await apiClient.get(url);
    },
    enabled: activeTab === 'MOVEMENTS'
  });
  const movements = movementsData?.items || [];

  // 4. Fetch Stock Adjustments
  const {
    data: adjustments = [],
    isLoading: adjLoading,
    refetch: refetchAdjustments
  } = useQuery({
    queryKey: ['adjustments-list'],
    queryFn: async () => (await apiClient.get('/inventory/adjustments')) || [],
    enabled: activeTab === 'ADJUSTMENTS'
  });

  const now = new Date();

  // Compute FEFO Priority #1 Batches
  // For each medicine, the active batch with stock > 0 that has earliest expiryDate is FEFO #1
  const fefoPriorityBatchIds = useMemo(() => {
    const medEarliestMap = new Map<string, { batchId: string; expiry: number }>();
    const currentTime = Date.now();
    batches.forEach((b: any) => {
      if ((b.status === 'ACTIVE' || b.status === 'NEAR_EXPIRY') && Number(b.quantityOnHand) > 0) {
        const expTime = new Date(b.expiryDate).getTime();
        const medId = b.medicineId?.toString();
        if (medId && expTime > currentTime) {
          const current = medEarliestMap.get(medId);
          if (!current || expTime < current.expiry) {
            medEarliestMap.set(medId, { batchId: b.id.toString(), expiry: expTime });
          }
        }
      }
    });
    return new Set(Array.from(medEarliestMap.values()).map((v) => v.batchId));
  }, [batches]);

  // Aggregate active, non-expired sellable stock per medicine for Automatic Low Stock Notifications
  const lowStockAlertItems = useMemo(() => {
    const stockMap = new Map<string, number>();
    const currentMs = Date.now();
    allBatches.forEach((b: any) => {
      if (b.status !== 'ACTIVE' || new Date(b.expiryDate).getTime() <= currentMs) return;
      const medId = b.medicineId?.toString();
      if (medId) {
        const cur = stockMap.get(medId) || 0;
        stockMap.set(medId, cur + Number(b.quantityOnHand || 0));
      }
    });

    const alerts: Array<{
      medicine: any;
      currentStock: number;
      reorderLevel: number;
      minStockLevel: number;
      shortfall: number;
    }> = [];

    medicines.forEach((m: any) => {
      const currentStock = stockMap.get(m.id.toString()) || 0;
      const reorderLevel = Number(m.reorderLevel || 50);
      const minStockLevel = Number(m.minStockLevel || m.reorderLevel || 50);

      if (currentStock <= reorderLevel) {
        alerts.push({
          medicine: m,
          currentStock,
          reorderLevel,
          minStockLevel,
          shortfall: reorderLevel - currentStock
        });
      }
    });

    return alerts.sort((a, b) => b.shortfall - a.shortfall);
  }, [allBatches, medicines]);

  // Filter batches for table
  const filteredBatches = useMemo(() => {
    return batches.filter((b: any) => {
      if (activeTab === 'EXPIRING' && expirySubFilter === 'EXPIRED') {
        const expDate = new Date(b.expiryDate);
        if (expDate >= now && b.status !== 'EXPIRED') return false;
      }
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        b.batchNumber?.toLowerCase().includes(q) ||
        b.medicine?.name?.toLowerCase().includes(q) ||
        b.medicine?.brandName?.toLowerCase().includes(q) ||
        b.rackLocation?.toLowerCase().includes(q) ||
        b.medicine?.rackLocation?.toLowerCase().includes(q) ||
        b.medicine?.warehouseLocation?.toLowerCase().includes(q) ||
        b.medicine?.storageCondition?.toLowerCase().includes(q)
      );
    });
  }, [batches, search, activeTab, expirySubFilter]);

  // General Metrics
  const totalStockUnits = allBatches.reduce((acc: number, b: any) => acc + Number(b.quantityOnHand || 0), 0);
  const nearExpiryCount = allBatches.filter((b: any) => {
    const exp = new Date(b.expiryDate);
    const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 3600 * 24));
    return diffDays > 0 && diffDays <= 60 && b.status === 'ACTIVE';
  }).length;
  const expiredLotsCount = allBatches.filter((b: any) => {
    const exp = new Date(b.expiryDate);
    return exp <= now || b.status === 'EXPIRED';
  }).length;

  const handleQuarantine = async () => {
    if (!quarantineModalBatch) return;
    try {
      await apiClient.patch(`/batches/${quarantineModalBatch.id}/quarantine`, {
        reason: quarantineReason || 'Quarantined by Inventory Officer / Safety Recall'
      });
      setQuarantineModalBatch(null);
      setQuarantineReason('');
      refetchBatches();
      refetchAllBatches();
      toast.success('Batch quarantined successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to quarantine batch');
    }
  };

  const handleCreateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjBatchId || adjPhysicalQty === '') {
      toast.warning('Please select a batch and specify counted physical quantity');
      return;
    }
    const parsedQty = parseFloat(adjPhysicalQty);
    if (isNaN(parsedQty) || parsedQty < 0) {
      toast.warning('Physical quantity must be a non-negative number');
      return;
    }
    setIsSubmittingAdj(true);
    try {
      await apiClient.post('/inventory/adjustments', {
        reason: adjReason,
        notes: adjNotes || undefined,
        items: [
          {
            batchId: adjBatchId,
            physicalQuantity: parsedQty
          }
        ]
      });
      setIsAdjModalOpen(false);
      setAdjBatchId('');
      setAdjPhysicalQty('');
      setAdjNotes('');
      refetchAdjustments();
      refetchBatches();
      refetchAllBatches();
      toast.success('Stock adjustment submitted for manager approval');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create adjustment');
    } finally {
      setIsSubmittingAdj(false);
    }
  };

  const handleApproveAdjustment = async (adjId: string) => {
    const confirmed = await confirmModal({
      title: 'Approve Stock Adjustment',
      message: 'Approve this stock adjustment and update batch inventory?\nThis will update batch inventory levels and record a stock movement ledger entry.',
      confirmText: 'Approve Adjustment',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (!confirmed) return;
    try {
      await apiClient.patch(`/inventory/adjustments/${adjId}/approve`, {});
      refetchAdjustments();
      refetchBatches();
      refetchAllBatches();
      toast.success('Stock adjustment approved and stock updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve adjustment');
    }
  };

  // Quick Action: Write-off Damaged Stock shortcut
  const handleOpenDamageModal = (batch: any) => {
    setAdjBatchId(batch.id?.toString());
    setAdjReason('DAMAGED_IN_STORE');
    setAdjPhysicalQty('0'); // Set to 0 or remainder
    setAdjNotes(`Damaged stock write-off for batch ${batch.batchNumber}`);
    setIsAdjModalOpen(true);
  };

  // Quick Action: Expired Disposal shortcut
  const handleOpenExpiredDisposalModal = (batch: any) => {
    setAdjBatchId(batch.id?.toString());
    setAdjReason('EXPIRED_DISPOSAL');
    setAdjPhysicalQty('0');
    setAdjNotes(`Expired stock disposal directive for batch ${batch.batchNumber}`);
    setIsAdjModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Inventory & Stock Management
            </h2>
            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-full text-[11px] font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Sync
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time stock tracking, FEFO (First Expiry, First Out) enforcement, multi-tier pricing, location transfers, and audit verification
          </p>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => refetchBatches()}
            disabled={batchesFetching}
            className="gap-1.5 text-xs"
            title="Refresh Stock Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${batchesFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>

          <Button
            variant="secondary"
            onClick={() => {
              setTransferModalBatch(null);
              setIsTransferModalOpen(true);
            }}
            className="gap-1.5 text-xs"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600" />
            <span>Stock Transfer</span>
          </Button>

          <Button
            variant="secondary"
            onClick={() => {
              setReturnModalBatch(null);
              setIsReturnModalOpen(true);
            }}
            className="gap-1.5 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
            <span>Return to Supplier</span>
          </Button>

          <Button
            variant="secondary"
            onClick={() => {
              setAdjBatchId('');
              setAdjReason('PHYSICAL_COUNT_VARIANCE');
              setAdjPhysicalQty('');
              setAdjNotes('');
              setIsAdjModalOpen(true);
            }}
            className="gap-1.5 text-xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-violet-600" />
            <span>Record Adjustment</span>
          </Button>

          <Button onClick={() => setIsAddModalOpen(true)} className="gap-2 text-xs">
            <Plus className="w-4 h-4" />
            <span>Add Batch / Opening Stock</span>
          </Button>
        </div>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Total Batches in System</p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{batches.length}</p>
            <span className="text-xs text-slate-400 font-mono">FEFO sorted</span>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Real-Time Units On Hand</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{totalStockUnits.toLocaleString()} units</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Near-Expiry Attention (&lt;60d)</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-2xl font-bold text-rose-600">{nearExpiryCount}</p>
            <span className="text-xs text-rose-500 font-medium font-mono">FEFO Priority</span>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Low Stock Alerts (&le; Reorder)</p>
          <div className="flex items-center justify-between mt-1">
            <p className={`text-2xl font-bold ${lowStockAlertItems.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {lowStockAlertItems.length}
            </p>
            {lowStockAlertItems.length > 0 && (
              <button
                onClick={() => setIsLowStockBannerOpen(!isLowStockBannerOpen)}
                className="text-xs text-amber-600 hover:text-amber-700 font-semibold flex items-center gap-1"
              >
                <span>{isLowStockBannerOpen ? 'Hide' : 'View'} Alerts</span>
                {isLowStockBannerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Automatic Low Stock Notification Alert Banner */}
      {lowStockAlertItems.length > 0 && isLowStockBannerOpen && (
        <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-slate-900 dark:to-slate-800 border-2 border-amber-300 dark:border-amber-700 rounded-2xl shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  Automatic Low Stock Notification Alert ({lowStockAlertItems.length} medicines below Reorder Level)
                </h4>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  The following medicines have reached or fallen below their configured Minimum Stock / Reorder Thresholds.
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsLowStockBannerOpen(false)}
              className="text-amber-700 hover:text-amber-900 p-1"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-x-auto max-h-56 overflow-y-auto">
            <table className="w-full text-left text-xs bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-amber-200 dark:border-amber-800">
              <thead className="bg-amber-100/60 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 font-semibold uppercase">
                <tr>
                  <th className="px-4 py-2">Medicine</th>
                  <th className="px-4 py-2">Dosage Form</th>
                  <th className="px-4 py-2 text-right">Current Live Stock</th>
                  <th className="px-4 py-2 text-right">Min Stock / Reorder Level</th>
                  <th className="px-4 py-2 text-right">Shortfall to Reorder</th>
                  <th className="px-4 py-2 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 dark:divide-amber-900/40">
                {lowStockAlertItems.map(({ medicine: m, currentStock, reorderLevel, minStockLevel, shortfall }) => (
                  <tr key={m.id} className="hover:bg-amber-50/50 dark:hover:bg-amber-950/20">
                    <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">
                      {m.brandName || m.name} ({m.strength})
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{m.dosageForm}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-600">
                      {currentStock.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                      {reorderLevel.toLocaleString()} units
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-amber-600">
                      -{shortfall.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        onClick={() => {
                          setIsAddModalOpen(true);
                        }}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold"
                      >
                        + Add Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Primary Navigation Tabs */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'ALL'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Batches (FEFO Enforced)</span>
          </button>

          <button
            onClick={() => setActiveTab('EXPIRING')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'EXPIRING'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Expiry Watch & Expired Stock</span>
          </button>

          <button
            onClick={() => setActiveTab('VERIFICATION')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'VERIFICATION'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/20'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Physical Stock Verification</span>
          </button>

          <button
            onClick={() => setActiveTab('ADJUSTMENTS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'ADJUSTMENTS'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/20'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Stock Adjustments & Damage</span>
          </button>

          <button
            onClick={() => setActiveTab('MOVEMENTS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'MOVEMENTS'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/20'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Stock Movement History</span>
          </button>

          <button
            onClick={() => setActiveTab('REPORTS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'REPORTS'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/20'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Batch-Wise Stock Reports</span>
          </button>
        </div>

        {/* Sub-Filters for Expiry Tab */}
        {activeTab === 'EXPIRING' && (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['30', '60', '90', 'EXPIRED'] as const).map((filterVal) => (
              <button
                key={filterVal}
                onClick={() => setExpirySubFilter(filterVal)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  expirySubFilter === filterVal
                    ? filterVal === 'EXPIRED'
                      ? 'bg-rose-700 text-white shadow-sm'
                      : 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {filterVal === 'EXPIRED' ? '🛑 Expired Stock' : `< ${filterVal} Days ${filterVal === '30' ? '🔥' : ''}`}
              </button>
            ))}
          </div>
        )}

        {/* Search Bar for Batch Tables */}
        {(activeTab === 'ALL' || activeTab === 'EXPIRING') && (
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search medicine, batch #, shelf..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        )}
      </div>

      {/* TAB 1 & 2: Active Batches Table & Expiry Watch */}
      {(activeTab === 'ALL' || activeTab === 'EXPIRING') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5">Medicine & Formulation</th>
                  <th className="px-5 py-3.5">Batch # & Location</th>
                  <th className="px-5 py-3.5">Mfg Date</th>
                  <th className="px-5 py-3.5">Expiry Date (FEFO)</th>
                  <th className="px-5 py-3.5 text-right">Purchase Price (Cost)</th>
                  <th className="px-5 py-3.5 text-right">Retail Price</th>
                  <th className="px-5 py-3.5 text-right">Qty On Hand</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {batchesLoading ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                      Loading batch inventory...
                    </td>
                  </tr>
                ) : filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                      No matching batches found.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((b: any, index: number) => {
                    const expDate = new Date(b.expiryDate);
                    const diffDays = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 3600 * 24));
                    const isExpired = diffDays <= 0 || b.status === 'EXPIRED';
                    const isNear = diffDays > 0 && diffDays <= 60;
                    const isFefoPriority = fefoPriorityBatchIds.has(b.id.toString());
                    const isNearBottom = index >= filteredBatches.length - 2 && filteredBatches.length > 2;

                    return (
                      <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        {/* Medicine Info */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white text-sm">
                              {b.medicine?.brandName || b.medicine?.name}
                            </span>
                            {isFefoPriority && (
                              <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded font-black text-[10px] tracking-wide border border-emerald-300 dark:border-emerald-700/50 shadow-xs">
                                FEFO Priority #1
                              </span>
                            )}
                          </div>
                          <div className="text-slate-400 text-xs mt-0.5">
                            {b.medicine?.name} • {b.medicine?.strength} • {b.medicine?.dosageForm}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Reorder Level: {b.medicine?.reorderLevel || 50} units
                          </div>
                        </td>

                        {/* Batch Number & Detailed Storage Location */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">
                              {b.batchNumber}
                            </span>
                            <button
                              onClick={() => {
                                setStockModalBatch(b);
                                setIsStockModalOpen(true);
                              }}
                              className="text-[10px] text-sky-600 hover:text-sky-700 dark:text-sky-400 font-semibold hover:underline"
                              title="Edit Storage Location & Details"
                            >
                              [Edit]
                            </button>
                          </div>

                          {/* Shelf / Rack Location */}
                          <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-medium">
                            <MapPin className="w-3 h-3 text-sky-500 shrink-0" />
                            <span>
                              Shelf: <strong>{b.rackLocation || b.medicine?.rackLocation || 'Unassigned'}</strong>
                            </span>
                          </div>

                          {/* Warehouse Location & Storage Condition */}
                          <div className="flex flex-col gap-0.5 mt-1 text-[10px] text-slate-500">
                            {b.medicine?.warehouseLocation && (
                              <div className="flex items-center gap-1">
                                <Warehouse className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{b.medicine.warehouseLocation}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1">
                              <ThermometerSnowflake className="w-3 h-3 text-cyan-500 shrink-0" />
                              <span className="truncate max-w-[170px]" title={b.medicine?.storageCondition || 'Room Temp (<25°C)'}>
                                {b.medicine?.storageCondition || 'Store below 25°C'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Manufacturing Date */}
                        <td className="px-5 py-4 text-slate-600 dark:text-slate-400">
                          {b.mfgDate ? formatDate(b.mfgDate) : <span className="text-slate-400">-</span>}
                        </td>

                        {/* Expiry Date */}
                        <td className="px-5 py-4">
                          <div className="font-semibold text-slate-700 dark:text-slate-300">
                            {formatDate(b.expiryDate)}
                          </div>
                          <div className="text-xs mt-0.5">
                            {isExpired ? (
                              <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 rounded text-[10px] font-bold">
                                Expired ({Math.abs(diffDays)}d ago)
                              </span>
                            ) : isNear ? (
                              <span className="text-amber-600 font-bold flex items-center gap-1">
                                <Flame className="w-3 h-3" /> Expires in {diffDays}d
                              </span>
                            ) : (
                              <span className="text-emerald-600 font-medium">{diffDays}d remaining</span>
                            )}
                          </div>
                        </td>

                        {/* Cost Price */}
                        <td className="px-5 py-4 text-right font-mono text-slate-700 dark:text-slate-300">
                          {formatLKR(b.costPrice)}
                        </td>

                        {/* Retail Price */}
                        <td className="px-5 py-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatLKR(b.sellingPrice)}
                        </td>

                        {/* Quantity On Hand & Quick Edit */}
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <span
                              className={`font-mono text-sm font-extrabold ${
                                Number(b.quantityOnHand) === 0
                                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {Number(b.quantityOnHand).toLocaleString()}
                            </span>
                            <span className="text-[10px] text-slate-400">units</span>
                            <button
                              onClick={() => {
                                setStockModalBatch(b);
                                setIsStockModalOpen(true);
                              }}
                              className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition-colors"
                              title="Update Live Stock Count & Storage"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {Number(b.quantityOnHand) === 0 ? (
                            <span className="inline-block px-1.5 py-0.5 bg-rose-50 dark:bg-rose-950/50 text-rose-600 rounded text-[9px] font-bold mt-0.5">
                              Out of Stock
                            </span>
                          ) : Number(b.quantityOnHand) <= Number(b.medicine?.reorderLevel || 50) ? (
                            <span className="inline-block px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950/50 text-amber-600 rounded text-[9px] font-bold mt-0.5">
                              Low Stock
                            </span>
                          ) : null}
                        </td>

                        {/* Status */}
                        <td className="px-5 py-4 text-center">
                          <Badge
                            variant={
                              b.status === 'ACTIVE'
                                ? 'success'
                                : b.status === 'QUARANTINED'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {b.status}
                          </Badge>
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5 relative">
                            {/* Primary: Update Stock & Storage */}
                            <button
                              onClick={() => {
                                setStockModalBatch(b);
                                setIsStockModalOpen(true);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 rounded-lg flex items-center gap-1 border border-emerald-200 dark:border-emerald-800 transition-colors shrink-0 shadow-xs"
                              title="Update Batch Stock, Storage & Pricing"
                            >
                              <PackageCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Update Stock</span>
                            </button>

                            {/* Actions Dropdown Popup Trigger */}
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveActionBatchId(activeActionBatchId === b.id.toString() ? null : b.id.toString());
                                }}
                                className={`px-2 py-1 text-xs font-semibold rounded-lg flex items-center gap-1 border transition-all ${
                                  activeActionBatchId === b.id.toString()
                                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 shadow-sm'
                                    : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                }`}
                                title="Open Actions Menu"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Actions</span>
                                <ChevronDown className={`w-3 h-3 transition-transform ${activeActionBatchId === b.id.toString() ? 'rotate-180' : ''}`} />
                              </button>

                              {/* Action Popup Modal / Menu */}
                              {activeActionBatchId === b.id.toString() && (
                                <>
                                  {/* Backdrop to dismiss on outside click */}
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveActionBatchId(null);
                                    }}
                                  />

                                  {/* Floating Dropdown Card */}
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className={`absolute right-0 ${
                                      isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                    } z-50 w-64 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-1.5 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-150`}
                                  >
                                    <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between mb-1">
                                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                                        Batch {b.batchNumber}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-medium">Batch Actions</span>
                                    </div>

                                    {/* Print Barcode */}
                                    <button
                                      onClick={() => {
                                        setActiveActionBatchId(null);
                                        setBarcodeModalBatch(b);
                                      }}
                                      className="w-full text-left px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2.5 transition-colors group"
                                    >
                                      <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform shrink-0">
                                        <Barcode className="w-3.5 h-3.5" />
                                      </div>
                                      <div>
                                        <div className="font-semibold text-slate-800 dark:text-slate-100">Print Shelf Barcode</div>
                                        <p className="text-[10px] text-slate-400">Generate 1D thermal label sticker</p>
                                      </div>
                                    </button>

                                    {/* Transfer Shelf / Location */}
                                    <button
                                      onClick={() => {
                                        setActiveActionBatchId(null);
                                        setTransferModalBatch(b);
                                        setIsTransferModalOpen(true);
                                      }}
                                      className="w-full text-left px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2.5 transition-colors group"
                                    >
                                      <div className="w-6 h-6 rounded-md bg-sky-50 dark:bg-sky-950/50 flex items-center justify-center text-sky-600 group-hover:scale-110 transition-transform shrink-0">
                                        <ArrowRightLeft className="w-3.5 h-3.5" />
                                      </div>
                                      <div>
                                        <div className="font-semibold text-slate-800 dark:text-slate-100">Transfer Shelf Location</div>
                                        <p className="text-[10px] text-slate-400">Move batch stock to another shelf</p>
                                      </div>
                                    </button>

                                    {/* Return to Supplier */}
                                    <button
                                      onClick={() => {
                                        setActiveActionBatchId(null);
                                        setReturnModalBatch(b);
                                        setIsReturnModalOpen(true);
                                      }}
                                      className="w-full text-left px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2.5 transition-colors group"
                                    >
                                      <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform shrink-0">
                                        <RotateCcw className="w-3.5 h-3.5" />
                                      </div>
                                      <div>
                                        <div className="font-semibold text-slate-800 dark:text-slate-100">Return to Supplier</div>
                                        <p className="text-[10px] text-slate-400">Create vendor debit note</p>
                                      </div>
                                    </button>

                                    {/* Quarantine Action with Icon */}
                                    {b.status === 'ACTIVE' ? (
                                      <button
                                        onClick={() => {
                                          setActiveActionBatchId(null);
                                          setQuarantineModalBatch(b);
                                        }}
                                        className="w-full text-left px-2.5 py-2 text-xs text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg flex items-center gap-2.5 transition-colors group"
                                      >
                                        <div className="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform shrink-0">
                                          <ShieldAlert className="w-3.5 h-3.5" />
                                        </div>
                                        <div>
                                          <div className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                                            <span>Quarantine Batch</span>
                                            <span className="text-[9px] px-1 py-0.2 bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 rounded font-bold">Safety</span>
                                          </div>
                                          <p className="text-[10px] text-slate-400">Isolate from POS counter dispensing</p>
                                        </div>
                                      </button>
                                    ) : b.status === 'QUARANTINED' ? (
                                      <div className="px-2.5 py-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 rounded-lg flex items-center gap-2.5">
                                        <div className="w-6 h-6 rounded-md bg-amber-200 dark:bg-amber-900/70 flex items-center justify-center text-amber-700 shrink-0">
                                          <ShieldAlert className="w-3.5 h-3.5" />
                                        </div>
                                        <div>
                                          <div className="font-semibold text-amber-900 dark:text-amber-200">Currently Quarantined</div>
                                          <p className="text-[10px] text-slate-400">Already blocked from customer checkout</p>
                                        </div>
                                      </div>
                                    ) : null}

                                    {/* Damage Write-off */}
                                    <button
                                      onClick={() => {
                                        setActiveActionBatchId(null);
                                        handleOpenDamageModal(b);
                                      }}
                                      className="w-full text-left px-2.5 py-2 text-xs text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg flex items-center gap-2.5 transition-colors group"
                                    >
                                      <div className="w-6 h-6 rounded-md bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-600 group-hover:scale-110 transition-transform shrink-0">
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </div>
                                      <div>
                                        <div className="font-semibold text-rose-800 dark:text-rose-300">Damage Write-off</div>
                                        <p className="text-[10px] text-slate-400">Log damage & adjust stock count</p>
                                      </div>
                                    </button>

                                    {/* Expired Disposal */}
                                    {isExpired && (
                                      <button
                                        onClick={() => {
                                          setActiveActionBatchId(null);
                                          handleOpenExpiredDisposalModal(b);
                                        }}
                                        className="w-full text-left px-2.5 py-2 text-xs text-rose-800 dark:text-rose-300 bg-rose-50/50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/50 rounded-lg flex items-center gap-2.5 transition-colors group border border-rose-200 dark:border-rose-900/50"
                                      >
                                        <div className="w-6 h-6 rounded-md bg-rose-200 dark:bg-rose-800/60 flex items-center justify-center text-rose-700 group-hover:scale-110 transition-transform shrink-0">
                                          <Flame className="w-3.5 h-3.5" />
                                        </div>
                                        <div>
                                          <div className="font-semibold text-rose-900 dark:text-rose-200">Dispose Expired Batch</div>
                                          <p className="text-[10px] text-slate-400">Authorize disposal directive</p>
                                        </div>
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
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
      )}

      {/* TAB 3: Physical Stock Verification Worksheet */}
      {activeTab === 'VERIFICATION' && (
        <PhysicalVerificationWorksheet
          batches={batches}
          onAuditSubmitted={() => {
            refetchBatches();
            refetchAdjustments();
            setActiveTab('ADJUSTMENTS');
          }}
        />
      )}

      {/* TAB 4: Stock Adjustments Management */}
      {activeTab === 'ADJUSTMENTS' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Stock Adjustments, Damaged Stock & Discrepancies
              </h3>
              <p className="text-xs text-slate-400">
                Audited stock reconciliations requiring manager approval before applying quantity deltas to live inventory
              </p>
            </div>
            <Button onClick={() => setIsAdjModalOpen(true)} className="gap-2 text-xs">
              <Plus className="w-4 h-4" />
              <span>Record New Adjustment</span>
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Adjustment #</th>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5">Reason Category</th>
                  <th className="px-6 py-3.5">Batch Items & Variance</th>
                  <th className="px-6 py-3.5">Initiated By</th>
                  <th className="px-6 py-3.5 text-center">Status</th>
                  <th className="px-6 py-3.5 text-right">Approval Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {adjLoading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                      Loading stock adjustments...
                    </td>
                  </tr>
                ) : adjustments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                      No stock adjustments recorded.
                    </td>
                  </tr>
                ) : (
                  adjustments.map((adj: any) => (
                    <tr key={adj.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {adj.adjustmentNumber}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">{formatDateTime(adj.createdAt)}</td>
                      <td className="px-6 py-3.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {adj.reason.replace(/_/g, ' ')}
                        </span>
                        {adj.notes && <p className="text-[11px] text-slate-400 mt-0.5">{adj.notes}</p>}
                      </td>
                      <td className="px-6 py-3.5">
                        {adj.items?.map((item: any) => (
                          <div key={item.id} className="text-xs">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {item.batch?.medicine?.brandName || item.batch?.medicine?.name} ({item.batch?.batchNumber})
                            </span>
                            <span className="ml-1 text-slate-400">
                              Sys: {item.systemQuantity} &rarr; Phys: {item.physicalQuantity} (
                              <span className={item.variance < 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-bold'}>
                                {item.variance > 0 ? `+${item.variance}` : item.variance}
                              </span>
                              )
                            </span>
                          </div>
                        ))}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">
                        {adj.creator?.fullName || 'Staff'}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <Badge
                          variant={
                            adj.status === 'APPROVED'
                              ? 'success'
                              : adj.status === 'PENDING'
                              ? 'warning'
                              : 'danger'
                          }
                        >
                          {adj.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {adj.status === 'PENDING' && (
                          <button
                            onClick={() => handleApproveAdjustment(adj.id)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
                          >
                            Approve
                          </button>
                        )}
                        {adj.status === 'APPROVED' && (
                          <span className="text-xs text-slate-400 font-medium">
                            Approved by {adj.approver?.fullName || 'Manager'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Immutable Stock Movement Ledger */}
      {activeTab === 'MOVEMENTS' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm space-y-4">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Immutable Stock Movement Ledger
              </h3>
              <p className="text-xs text-slate-400">
                Write-only audit trail recording every purchase, dispensation, return, variance, and damage write-off
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Filter Event:</span>
              <select
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
              >
                <option value="ALL">All Movement Events</option>
                <option value="PURCHASE">GRN Purchases (+)</option>
                <option value="SALE">POS Sales (-)</option>
                <option value="SALE_RETURN">Customer Returns (+)</option>
                <option value="PURCHASE_RETURN">Supplier Returns (-)</option>
                <option value="PHYSICAL_COUNT_VARIANCE">Physical Count (+/-)</option>
                <option value="ADJUSTMENT_DAMAGE">Damaged / Expired (-)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Timestamp</th>
                  <th className="px-6 py-3.5">Medicine & Batch</th>
                  <th className="px-6 py-3.5">Movement Type</th>
                  <th className="px-6 py-3.5 text-right">Delta Qty</th>
                  <th className="px-6 py-3.5 text-right">Balance After</th>
                  <th className="px-6 py-3.5">Reference ID</th>
                  <th className="px-6 py-3.5">Notes</th>
                  <th className="px-6 py-3.5">Logged By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {movementsLoading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                      Loading stock audit movements...
                    </td>
                  </tr>
                ) : movements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                      No stock movement entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  movements.map((m: any) => {
                    const isPositive = Number(m.quantityDelta) > 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-3.5 text-slate-500">{formatDateTime(m.createdAt)}</td>
                        <td className="px-6 py-3.5">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {m.batch?.medicine?.brandName || m.batch?.medicine?.name}
                          </span>
                          <span className="text-slate-400 ml-1 font-mono text-[11px]">
                            ({m.batch?.batchNumber})
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              m.movementType === 'PURCHASE'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : m.movementType === 'SALE'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : m.movementType === 'SALE_RETURN'
                                ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                                : m.movementType === 'PURCHASE_RETURN'
                                ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {m.movementType}
                          </span>
                        </td>
                        <td
                          className={`px-6 py-3.5 text-right font-mono font-bold ${
                            isPositive ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isPositive ? `+${m.quantityDelta}` : m.quantityDelta}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono text-slate-900 dark:text-white font-semibold">
                          {m.balanceAfter}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-slate-500">
                          {m.referenceType} #{m.referenceId}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400 text-xs">
                          {m.note || '-'}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">
                          {m.user?.fullName || m.user?.username || 'System'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: Batch-Wise Stock Reports & Valuation Sheet */}
      {activeTab === 'REPORTS' && <BatchStockReport batches={batches} />}

      {/* Modal 1: Add Batch / Opening Stock */}
      <AddBatchModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        medicines={medicines}
        onSuccess={() => {
          refetchBatches();
          refetchAllBatches();
        }}
      />

      {/* Modal 1.5: Update Batch Stock & Storage Details */}
      <UpdateBatchStockModal
        isOpen={isStockModalOpen}
        onClose={() => {
          setIsStockModalOpen(false);
          setStockModalBatch(null);
        }}
        batch={stockModalBatch}
        onSuccess={() => {
          refetchBatches();
          refetchAllBatches();
        }}
      />

      {/* Modal 2: Stock Transfer Modal */}
      <StockTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setTransferModalBatch(null);
        }}
        batch={transferModalBatch}
        batches={batches}
        onSuccess={() => {
          refetchBatches();
          refetchAllBatches();
        }}
      />

      {/* Modal 3: Stock Return to Supplier Modal */}
      <StockReturnModal
        isOpen={isReturnModalOpen}
        onClose={() => {
          setIsReturnModalOpen(false);
          setReturnModalBatch(null);
        }}
        batch={returnModalBatch}
        batches={batches}
        onSuccess={() => {
          refetchBatches();
          refetchAllBatches();
        }}
      />

      {/* Modal 4: Quarantine Batch Modal */}
      <Modal
        isOpen={!!quarantineModalBatch}
        onClose={() => setQuarantineModalBatch(null)}
        title="Quarantine Medicine Batch"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Quarantining batch{' '}
            <strong className="text-slate-900 dark:text-white font-mono">
              {quarantineModalBatch?.batchNumber}
            </strong>{' '}
            will instantly prevent it from being dispensed in the POS terminal.
          </p>
          <Input
            label="Reason for Quarantine / NMRA Recall"
            placeholder="e.g. Discolored tablets / NMRA batch recall directive"
            value={quarantineReason}
            onChange={(e) => setQuarantineReason(e.target.value)}
            autoFocus
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" onClick={() => setQuarantineModalBatch(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleQuarantine}>
              Confirm Quarantine
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal 5: Record Stock Adjustment Modal (Damage, Expiry, Variance, Theft) */}
      <Modal
        isOpen={isAdjModalOpen}
        onClose={() => setIsAdjModalOpen(false)}
        title="Record Stock Adjustment / Damage Write-Off"
      >
        <form onSubmit={handleCreateAdjustment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Batch to Adjust *
            </label>
            <select
              value={adjBatchId}
              onChange={(e) => setAdjBatchId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500"
              required
            >
              <option value="">-- Choose Batch --</option>
              {batches.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.medicine?.brandName || b.medicine?.name} | Batch: {b.batchNumber} | Current Stock: {b.quantityOnHand} units
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Adjustment Reason *
              </label>
              <select
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500"
              >
                <option value="PHYSICAL_COUNT_VARIANCE">Physical Count Variance</option>
                <option value="DAMAGED_IN_STORE">Damaged In Store</option>
                <option value="EXPIRED_DISPOSAL">Expired Stock Disposal</option>
                <option value="THEFT_OR_LOSS">Theft or Unaccounted Loss</option>
              </select>
            </div>
            <Input
              label="New Physical Quantity *"
              type="number"
              step="any"
              required
              placeholder="Counted quantity on shelf"
              value={adjPhysicalQty}
              onChange={(e) => setAdjPhysicalQty(e.target.value)}
            />
          </div>

          <Input
            label="Audit Notes / Explanation"
            placeholder="e.g. Broken vial during shelf rearrangement / count discrepancy found in Shelf B2"
            value={adjNotes}
            onChange={(e) => setAdjNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" type="button" onClick={() => setIsAdjModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmittingAdj}>
              {isSubmittingAdj ? 'Submitting...' : 'Submit for Approval'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 6: Barcode Label Print Preview Modal */}
      <Modal
        isOpen={!!barcodeModalBatch}
        onClose={() => setBarcodeModalBatch(null)}
        title="Print Pharmacy Barcode Shelf Label"
        maxWidth="sm"
      >
        {barcodeModalBatch && (
          <div className="space-y-4">
            <div className="p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-white text-slate-900 text-center font-mono space-y-1">
              <p className="font-extrabold text-sm uppercase">
                {barcodeModalBatch.medicine?.brandName || barcodeModalBatch.medicine?.name}
              </p>
              <p className="text-xs text-slate-600">
                {barcodeModalBatch.medicine?.name} • {barcodeModalBatch.medicine?.strength}
              </p>
              <div className="py-2 flex flex-col items-center justify-center">
                <div className="h-10 w-44 bg-slate-900 flex items-center justify-center text-white tracking-widest font-black text-xs">
                  ||||| {barcodeModalBatch.batchNumber} |||||
                </div>
                <span className="text-[10px] text-slate-500 mt-1 font-mono">
                  {barcodeModalBatch.medicine?.barcode || barcodeModalBatch.batchNumber}
                </span>
              </div>
              <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-200">
                <span>Exp: {formatDate(barcodeModalBatch.expiryDate)}</span>
                <span className="text-emerald-700">{formatLKR(barcodeModalBatch.sellingPrice)}</span>
              </div>
              <div className="text-[10px] text-slate-400 text-left pt-0.5">
                Loc: {barcodeModalBatch.rackLocation || 'Shelf'}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setBarcodeModalBatch(null)} className="flex-1">
                Close
              </Button>
              <Button onClick={() => window.print()} className="flex-1 gap-2">
                <Printer className="w-4 h-4" />
                <span>Print Label</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
