import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Boxes,
  Truck,
  Calculator,
  AlertTriangle,
  ArrowRight,
  Info
} from 'lucide-react';
import {
  classificationService,
  SellingUnitItem,
  PurchaseUnitItem
} from '../../services/classification.service';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { toast } from '../../stores/useToastStore';
import { confirmModal } from '../../stores/useConfirmStore';

export const UnitManagementTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeSubTab, setActiveSubTab] = useState<'selling' | 'purchase' | 'calculator'>('selling');

  // Search & Filters
  const [sellingSearch, setSellingSearch] = useState('');
  const [sellingTypeFilter, setSellingTypeFilter] = useState('');
  const [purchaseSearch, setPurchaseSearch] = useState('');

  // Modals
  const [isAddSellingModalOpen, setIsAddSellingModalOpen] = useState(false);
  const [editingSellingUnit, setEditingSellingUnit] = useState<SellingUnitItem | null>(null);

  const [isAddPurchaseModalOpen, setIsAddPurchaseModalOpen] = useState(false);
  const [editingPurchaseUnit, setEditingPurchaseUnit] = useState<PurchaseUnitItem | null>(null);

  // Forms
  const [sellingFormData, setSellingFormData] = useState({
    name: '',
    abbreviation: '',
    unitType: 'COUNT',
    allowDecimals: false,
    description: '',
    isActive: true
  });

  const [purchaseFormData, setPurchaseFormData] = useState({
    name: '',
    abbreviation: '',
    description: '',
    isActive: true
  });

  const [formError, setFormError] = useState('');

  // Calculator Playground state
  const [calcPurchaseUnit, setCalcPurchaseUnit] = useState('Box');
  const [calcConversionFactor, setCalcConversionFactor] = useState<number>(100);
  const [calcBaseUnit, setCalcBaseUnit] = useState('Tablet');
  const [calcPurchaseQty, setCalcPurchaseQty] = useState<number>(10);
  const [calcSaleQty, setCalcSaleQty] = useState<number>(15);

  // Queries
  const { data: sellingUnits = [], isLoading: isSellingLoading } = useQuery({
    queryKey: ['classification-selling-units', sellingSearch, sellingTypeFilter],
    queryFn: () =>
      classificationService.getSellingUnits(sellingSearch, sellingTypeFilter || undefined)
  });

  const { data: purchaseUnits = [], isLoading: isPurchaseLoading } = useQuery({
    queryKey: ['classification-purchase-units', purchaseSearch],
    queryFn: () => classificationService.getPurchaseUnits(purchaseSearch)
  });

  // Selling Unit Mutations
  const createSellingMutation = useMutation({
    mutationFn: (data: typeof sellingFormData) => classificationService.createSellingUnit(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-selling-units'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setIsAddSellingModalOpen(false);
      resetSellingForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to create selling unit')
  });

  const updateSellingMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof sellingFormData> }) =>
      classificationService.updateSellingUnit(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-selling-units'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setEditingSellingUnit(null);
      resetSellingForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to update selling unit')
  });

  const toggleSellingMutation = useMutation({
    mutationFn: (id: string) => classificationService.toggleSellingUnitActive(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['classification-selling-units'] })
  });

  const deleteSellingMutation = useMutation({
    mutationFn: (id: string) => classificationService.deleteSellingUnit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-selling-units'] });
      toast.success('Selling unit deleted successfully');
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete selling unit')
  });

  // Purchase Unit Mutations
  const createPurchaseMutation = useMutation({
    mutationFn: (data: typeof purchaseFormData) => classificationService.createPurchaseUnit(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-purchase-units'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setIsAddPurchaseModalOpen(false);
      resetPurchaseForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to create purchase unit')
  });

  const updatePurchaseMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof purchaseFormData> }) =>
      classificationService.updatePurchaseUnit(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-purchase-units'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setEditingPurchaseUnit(null);
      resetPurchaseForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to update purchase unit')
  });

  const togglePurchaseMutation = useMutation({
    mutationFn: (id: string) => classificationService.togglePurchaseUnitActive(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['classification-purchase-units'] })
  });

  const deletePurchaseMutation = useMutation({
    mutationFn: (id: string) => classificationService.deletePurchaseUnit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-purchase-units'] });
      toast.success('Purchase unit deleted successfully');
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete purchase unit')
  });

  const resetSellingForm = () => {
    setSellingFormData({
      name: '',
      abbreviation: '',
      unitType: 'COUNT',
      allowDecimals: false,
      description: '',
      isActive: true
    });
    setFormError('');
  };

  const resetPurchaseForm = () => {
    setPurchaseFormData({
      name: '',
      abbreviation: '',
      description: '',
      isActive: true
    });
    setFormError('');
  };

  const handleOpenEditSelling = (u: SellingUnitItem) => {
    setEditingSellingUnit(u);
    setSellingFormData({
      name: u.name,
      abbreviation: u.abbreviation,
      unitType: u.unitType,
      allowDecimals: u.allowDecimals,
      description: u.description || '',
      isActive: u.isActive
    });
    setFormError('');
  };

  const handleOpenEditPurchase = (u: PurchaseUnitItem) => {
    setEditingPurchaseUnit(u);
    setPurchaseFormData({
      name: u.name,
      abbreviation: u.abbreviation,
      description: u.description || '',
      isActive: u.isActive
    });
    setFormError('');
  };

  // Calculator calculations
  const totalReceivedStock = calcPurchaseQty * calcConversionFactor;
  const remainingStock = Math.max(0, totalReceivedStock - calcSaleQty);

  return (
    <div className="space-y-6">
      {/* Sub Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveSubTab('selling')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeSubTab === 'selling'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Selling Units ({sellingUnits.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('purchase')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeSubTab === 'purchase'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Purchase Units ({purchaseUnits.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('calculator')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeSubTab === 'calculator'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>Pack Size & Unit Conversion Rules</span>
        </button>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 1. SELLING UNITS SUB-TAB */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'selling' && (
        <div className="space-y-4">
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sellingSearch}
                  onChange={(e) => setSellingSearch(e.target.value)}
                  placeholder="Search selling unit..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <select
                value={sellingTypeFilter}
                onChange={(e) => setSellingTypeFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">All Unit Types</option>
                <option value="COUNT">Count (Discrete)</option>
                <option value="VOLUME">Volume (Liquid)</option>
                <option value="WEIGHT">Weight (Mass)</option>
                <option value="PACKAGING">Packaging</option>
              </select>
            </div>

            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                resetSellingForm();
                setIsAddSellingModalOpen(true);
              }}
              className="gap-1.5 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Selling Unit</span>
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-semibold">
                    <th className="py-3 px-4">Unit Name</th>
                    <th className="py-3 px-4">Abbreviation</th>
                    <th className="py-3 px-4">Unit Type</th>
                    <th className="py-3 px-4 text-center">Allow Decimals</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {isSellingLoading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">Loading selling units...</td>
                    </tr>
                  ) : sellingUnits.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">No selling units found.</td>
                    </tr>
                  ) : (
                    sellingUnits.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{u.name}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{u.abbreviation}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {u.unitType}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {u.allowDecimals ? (
                            <Badge variant="success">Yes (Fractional)</Badge>
                          ) : (
                            <span className="text-slate-400 font-medium">Integer Only</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{u.description || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => toggleSellingMutation.mutate(u.id)}
                            className="focus:outline-none"
                            title="Toggle active"
                          >
                            {u.isActive ? (
                              <Badge variant="success" className="cursor-pointer">Active</Badge>
                            ) : (
                              <Badge variant="danger" className="cursor-pointer">Inactive</Badge>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenEditSelling(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={async () => {
                                const confirmed = await confirmModal({
                                  title: 'Delete Selling Unit',
                                  message: `Are you sure you want to delete selling unit "${u.name}"?`,
                                  confirmText: 'Delete Unit',
                                  cancelText: 'Cancel',
                                  type: 'danger'
                                });
                                if (confirmed) {
                                  deleteSellingMutation.mutate(u.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* ----------------------------------------------------------------- */}
      {/* 2. PURCHASE UNITS SUB-TAB */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'purchase' && (
        <div className="space-y-4">
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={purchaseSearch}
                onChange={(e) => setPurchaseSearch(e.target.value)}
                placeholder="Search purchase unit..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                resetPurchaseForm();
                setIsAddPurchaseModalOpen(true);
              }}
              className="gap-1.5 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Purchase Unit</span>
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-semibold">
                    <th className="py-3 px-4">Purchase Unit Name</th>
                    <th className="py-3 px-4">Abbreviation</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {isPurchaseLoading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">Loading purchase units...</td>
                    </tr>
                  ) : purchaseUnits.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">No purchase units found.</td>
                    </tr>
                  ) : (
                    purchaseUnits.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                          <Truck className="w-4 h-4 text-emerald-600" />
                          <span>{u.name}</span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{u.abbreviation}</td>
                        <td className="py-3 px-4 text-slate-500">{u.description || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => togglePurchaseMutation.mutate(u.id)}
                            className="focus:outline-none"
                            title="Toggle active"
                          >
                            {u.isActive ? (
                              <Badge variant="success" className="cursor-pointer">Active</Badge>
                            ) : (
                              <Badge variant="danger" className="cursor-pointer">Inactive</Badge>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenEditPurchase(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={async () => {
                                const confirmed = await confirmModal({
                                  title: 'Delete Purchase Unit',
                                  message: `Are you sure you want to delete purchase unit "${u.name}"?`,
                                  confirmText: 'Delete Unit',
                                  cancelText: 'Cancel',
                                  type: 'danger'
                                });
                                if (confirmed) {
                                  deletePurchaseMutation.mutate(u.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* ----------------------------------------------------------------- */}
      {/* 3. UNIT CONVERSION & CALCULATOR SUB-TAB */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'calculator' && (
        <div className="space-y-6">
          <div className="p-6 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-slate-50 dark:to-slate-900 rounded-3xl border border-emerald-500/20 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-500/30">
                <Calculator className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Automated Pack Size & Stock Conversion Engine
                </h3>
                <p className="text-xs text-slate-500">
                  Calculates base stock quantity upon supplier receiving (GRN) and handles unit-based POS dispensing
                </p>
              </div>
            </div>

            {/* Interactive Playground Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  1. Purchase Unit
                </label>
                <select
                  value={calcPurchaseUnit}
                  onChange={(e) => setCalcPurchaseUnit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Box">Box</option>
                  <option value="Carton">Carton</option>
                  <option value="Pack">Pack</option>
                  <option value="Strip">Strip</option>
                  <option value="Bottle">Bottle</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  2. Conversion Factor (Units / {calcPurchaseUnit})
                </label>
                <input
                  type="number"
                  min="1"
                  value={calcConversionFactor}
                  onChange={(e) => setCalcConversionFactor(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  3. Base Stock Unit
                </label>
                <input
                  type="text"
                  value={calcBaseUnit}
                  onChange={(e) => setCalcBaseUnit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  4. Purchase Quantity Received
                </label>
                <input
                  type="number"
                  min="1"
                  value={calcPurchaseQty}
                  onChange={(e) => setCalcPurchaseQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  5. Dispensed / Sold Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  value={calcSaleQty}
                  onChange={(e) => setCalcSaleQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Live Visual Flow Diagram */}
            <div className="p-4 bg-emerald-500/5 dark:bg-emerald-950/20 rounded-2xl border border-emerald-500/20 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
              <div>
                <p className="text-[11px] text-slate-500 uppercase font-semibold">Purchase Inward</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {calcPurchaseQty} {calcPurchaseUnit}s
                </p>
                <p className="text-xs text-slate-400">1 {calcPurchaseUnit} = {calcConversionFactor} {calcBaseUnit}s</p>
              </div>

              <div className="flex items-center text-emerald-600">
                <ArrowRight className="w-6 h-6 hidden md:block" />
                <span className="text-xs font-bold px-2 py-1 bg-emerald-100 dark:bg-emerald-950/60 rounded-md md:hidden">
                  converts to
                </span>
              </div>

              <div>
                <p className="text-[11px] text-slate-500 uppercase font-semibold">Base Stock Deposited</p>
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {totalReceivedStock.toLocaleString()} {calcBaseUnit}s
                </p>
                <p className="text-xs text-slate-400">Atomic inventory ledger entry</p>
              </div>

              <div className="flex items-center text-emerald-600">
                <ArrowRight className="w-6 h-6 hidden md:block" />
                <span className="text-xs font-bold px-2 py-1 bg-emerald-100 dark:bg-emerald-950/60 rounded-md md:hidden">
                  after sale of {calcSaleQty} {calcBaseUnit}s
                </span>
              </div>

              <div>
                <p className="text-[11px] text-slate-500 uppercase font-semibold">Remaining Stock Balance</p>
                <p className="text-xl font-bold text-primary-600 dark:text-primary-400">
                  {remainingStock.toLocaleString()} {calcBaseUnit}s
                </p>
                <p className="text-xs text-slate-400">FEFO batch balance</p>
              </div>
            </div>
          </div>

          {/* Conversion Rules Specification Box */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Info className="w-4 h-4 text-emerald-600" />
              <span>Pharmaceutical Conversion Rules Enforced</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">1. Tablets & Capsules (Solid Oral)</p>
                <p>Purchased in Boxes or Strips. Converted to individual Tablets or Capsules in base inventory. Partial blister cuts supported when configured.</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">2. Syrups & Suspensions (Liquid)</p>
                <p>Purchased in Cartons of Bottles. Base unit is sealed Bottle (e.g. 100ml). Millilitre-based dispensing is prohibited unless compounding mode is active.</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">3. Topical Creams & Ointments</p>
                <p>Purchased in Cartons. Dispensed in whole sealed Tubes to maintain sterility and NMRA packaging integrity.</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">4. Injections & Ampoules</p>
                <p>Purchased in Packs or Boxes of 5/10/50 vials. Stock is tracked per individual Vial or Ampoule with FEFO batch lot control.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Selling Unit Modal */}
      {(isAddSellingModalOpen || editingSellingUnit) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Boxes className="w-5 h-5 text-emerald-600" />
              <span>{editingSellingUnit ? 'Edit Selling Unit' : 'Add Selling Unit'}</span>
            </h3>

            {formError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!sellingFormData.name.trim() || !sellingFormData.abbreviation.trim()) {
                  setFormError('Unit name and abbreviation are required');
                  return;
                }
                if (editingSellingUnit) {
                  updateSellingMutation.mutate({
                    id: editingSellingUnit.id,
                    data: sellingFormData
                  });
                } else {
                  createSellingMutation.mutate(sellingFormData);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Unit Name *
                </label>
                <input
                  type="text"
                  required
                  value={sellingFormData.name}
                  onChange={(e) => setSellingFormData({ ...sellingFormData, name: e.target.value })}
                  placeholder="e.g. Tablet, Capsule, Millilitre (ml)"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Abbreviation *
                </label>
                <input
                  type="text"
                  required
                  value={sellingFormData.abbreviation}
                  onChange={(e) => setSellingFormData({ ...sellingFormData, abbreviation: e.target.value })}
                  placeholder="e.g. tab, cap, ml"
                  className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Unit Type
                </label>
                <select
                  value={sellingFormData.unitType}
                  onChange={(e) => setSellingFormData({ ...sellingFormData, unitType: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="COUNT">Count (Discrete items)</option>
                  <option value="VOLUME">Volume (ml, L)</option>
                  <option value="WEIGHT">Weight (g, kg, mcg)</option>
                  <option value="PACKAGING">Packaging (Strip, Box, Bottle)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="decimalSwitch"
                  checked={sellingFormData.allowDecimals}
                  onChange={(e) => setSellingFormData({ ...sellingFormData, allowDecimals: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500"
                />
                <label htmlFor="decimalSwitch" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Allow decimal / fractional quantities (e.g. for fluids or weights)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIsAddSellingModalOpen(false);
                    setEditingSellingUnit(null);
                    resetSellingForm();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={createSellingMutation.isPending || updateSellingMutation.isPending}
                >
                  {editingSellingUnit ? 'Save Changes' : 'Create Unit'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Purchase Unit Modal */}
      {(isAddPurchaseModalOpen || editingPurchaseUnit) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-600" />
              <span>{editingPurchaseUnit ? 'Edit Purchase Unit' : 'Add Purchase Unit'}</span>
            </h3>

            {formError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!purchaseFormData.name.trim() || !purchaseFormData.abbreviation.trim()) {
                  setFormError('Unit name and abbreviation are required');
                  return;
                }
                if (editingPurchaseUnit) {
                  updatePurchaseMutation.mutate({
                    id: editingPurchaseUnit.id,
                    data: purchaseFormData
                  });
                } else {
                  createPurchaseMutation.mutate(purchaseFormData);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Purchase Unit Name *
                </label>
                <input
                  type="text"
                  required
                  value={purchaseFormData.name}
                  onChange={(e) => setPurchaseFormData({ ...purchaseFormData, name: e.target.value })}
                  placeholder="e.g. Box, Carton, Pack, Tin"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Abbreviation *
                </label>
                <input
                  type="text"
                  required
                  value={purchaseFormData.abbreviation}
                  onChange={(e) => setPurchaseFormData({ ...purchaseFormData, abbreviation: e.target.value })}
                  placeholder="e.g. box, ctn, pk"
                  className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={purchaseFormData.description}
                  onChange={(e) => setPurchaseFormData({ ...purchaseFormData, description: e.target.value })}
                  placeholder="Commercial packaging description..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIsAddPurchaseModalOpen(false);
                    setEditingPurchaseUnit(null);
                    resetPurchaseForm();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={createPurchaseMutation.isPending || updatePurchaseMutation.isPending}
                >
                  {editingPurchaseUnit ? 'Save Changes' : 'Create Purchase Unit'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
