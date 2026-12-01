import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Pill,
  Edit2,
  Trash2,
  Eye,
  Layers,
  History,
  Download,
  Printer,
  Filter,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Barcode,
  Package,
  FolderTree,
  Upload,
  Tag,
  Factory
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { AddMedicineModal } from '../components/medicines/AddMedicineModal';
import { ViewMedicineModal } from '../components/medicines/ViewMedicineModal';
import { MedicineBatchesModal } from '../components/medicines/MedicineBatchesModal';
import { MedicineStockHistoryModal } from '../components/medicines/MedicineStockHistoryModal';
import { BulkImportModal } from '../components/medicines/BulkImportModal';
import { BrandsGenericsModal } from '../components/medicines/BrandsGenericsModal';
import { ManufacturersSuppliersModal } from '../components/medicines/ManufacturersSuppliersModal';
import { toast } from '../stores/useToastStore';
import { confirmModal } from '../stores/useConfirmStore';
import { ENV } from '../config/env';

export const MedicinesPage: React.FC = () => {
  // Query & Filter states
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandName, setBrandName] = useState('');
  const [dosageForm, setDosageForm] = useState('');
  const [prescriptionType, setPrescriptionType] = useState('');
  const [isActive, setIsActive] = useState('');
  const [sortBy, setSortBy] = useState('brandName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [isBrandsGenericsOpen, setIsBrandsGenericsOpen] = useState(false);
  const [isMfgSuppOpen, setIsMfgSuppOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<any>(null);
  const [viewingMedicine, setViewingMedicine] = useState<any>(null);
  const [batchesMedicine, setBatchesMedicine] = useState<any>(null);
  const [historyMedicine, setHistoryMedicine] = useState<any>(null);

  // Fetch medicines list
  const { data, isLoading, refetch } = useQuery({
    queryKey: [
      'medicines-list',
      page,
      limit,
      search,
      categoryId,
      brandName,
      dosageForm,
      prescriptionType,
      isActive,
      sortBy,
      sortOrder
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search: search.trim(),
        categoryId,
        brandName,
        dosageForm,
        prescriptionType,
        isActive,
        sortBy,
        sortOrder
      });
      return await apiClient.get(`/medicines?${params.toString()}`);
    }
  });

  // Metadata queries
  const { data: categories = [] } = useQuery({
    queryKey: ['medicines-meta-categories'],
    queryFn: async () => (await apiClient.get('/medicines/meta/categories')) || []
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['medicines-meta-brands'],
    queryFn: async () => (await apiClient.get<any[]>('/medicines/meta/brands')) || []
  });

  const { data: generics = [] } = useQuery({
    queryKey: ['medicines-meta-generics'],
    queryFn: async () => (await apiClient.get('/medicines/meta/generics')) || []
  });

  const { data: manufacturers = [] } = useQuery({
    queryKey: ['medicines-meta-manufacturers'],
    queryFn: async () => (await apiClient.get('/medicines/meta/manufacturers')) || []
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['medicines-meta-suppliers'],
    queryFn: async () => (await apiClient.get('/medicines/meta/suppliers')) || []
  });

  const medicines = data?.items || [];
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 };

  // Handlers
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setCategoryId('');
    setBrandName('');
    setDosageForm('');
    setPrescriptionType('');
    setIsActive('');
    setPage(1);
  };

  const handleToggleActive = async (med: any) => {
    try {
      await apiClient.patch(`/medicines/${med.id}/toggle-active`, {});
      toast.success(`Medicine "${med.brandName}" status updated`);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle status');
    }
  };

  const handleDelete = async (med: any) => {
    const confirmed = await confirmModal({
      title: 'Archive Medicine',
      message: `Are you sure you want to archive "${med.brandName}" (${med.skuCode})?\nThis safe deletion will archive it from POS sales while preserving historical audit and financial records.`,
      confirmText: 'Archive Medicine',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (!confirmed) return;

    try {
      const res: any = await apiClient.delete(`/medicines/${med.id}`);
      toast.success(res.message || `Medicine "${med.brandName}" archived successfully.`);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to archive medicine');
    }
  };

  // Export to CSV (Master Catalog Specifications)
  const handleExportCSV = () => {
    if (!medicines.length) {
      toast.warning('No medicines available to export.');
      return;
    }

    const headers = [
      'Medicine Code (SKU)',
      'Brand Name',
      'Generic Molecule',
      'Category',
      'Sub-Category',
      'Strength',
      'Dosage Form',
      'Manufacturer',
      'Barcode',
      'Pack Size',
      'Base Unit',
      'Route',
      'Storage Condition',
      'Prescription Required',
      'Narcotic',
      'Status in POS'
    ];

    const rows = medicines.map((m: any) => [
      `"${m.skuCode}"`,
      `"${m.brandName}"`,
      `"${m.name}"`,
      `"${m.category?.name || ''}"`,
      `"${m.subCategory || ''}"`,
      `"${m.strength}"`,
      `"${m.dosageForm}"`,
      `"${m.manufacturer?.name || ''}"`,
      `"${m.barcode || ''}"`,
      `"${m.packSize || ''}"`,
      `"${m.baseUnit}"`,
      `"${m.route || 'Oral'}"`,
      `"${m.storageCondition || ''}"`,
      m.prescriptionRequired ? 'Yes (Rx)' : 'No (OTC)',
      m.isNarcotic ? 'Yes' : 'No',
      m.isActive ? 'Active' : 'Inactive'
    ]);

    const csvContent = [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${ENV.APP_NAME.toLowerCase()}_medicines_master_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Print Catalog
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Pill className="w-6 h-6 text-emerald-600" />
            <span>Medicine Master Catalog</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Administer pharmaceutical master items, generic molecules, dosage forms, manufacturers, and packaging specifications
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/medicines/classification"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-xs"
          >
            <FolderTree className="w-3.5 h-3.5 text-emerald-600" />
            <span>Classification &amp; Units</span>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsBrandsGenericsOpen(true)}
            className="gap-1.5 bg-white dark:bg-slate-800"
          >
            <Tag className="w-3.5 h-3.5 text-emerald-600" />
            <span>Brands &amp; Generics</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsMfgSuppOpen(true)}
            className="gap-1.5 bg-white dark:bg-slate-800"
          >
            <Factory className="w-3.5 h-3.5 text-emerald-600" />
            <span>Manufacturers &amp; Suppliers</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsBulkImportOpen(true)}
            className="gap-1.5 bg-white dark:bg-slate-800"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-600" />
            <span>Bulk Import (CSV)</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCSV} className="gap-1.5">
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handlePrint} className="gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingMedicine(null);
              setIsAddModalOpen(true);
            }}
            className="gap-1.5 shadow-md shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Medicine</span>
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-3">
          {/* Search Input */}
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search Brand, Molecule, SKU or Barcode..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Categories</option>
              {categories.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Brand Filter */}
          <div>
            <select
              value={brandName}
              onChange={(e) => {
                setBrandName(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Brands</option>
              {brands.map((b: any, i: number) => (
                <option key={i} value={b.brandName}>
                  {b.brandName} ({b.count})
                </option>
              ))}
            </select>
          </div>

          {/* Dosage Form Filter */}
          <div>
            <select
              value={dosageForm}
              onChange={(e) => {
                setDosageForm(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Dosage Forms</option>
              <option value="TABLET">Tablet</option>
              <option value="CAPSULE">Capsule</option>
              <option value="SYRUP">Syrup</option>
              <option value="INJECTION">Injection</option>
              <option value="CREAM">Cream</option>
              <option value="OINTMENT">Ointment</option>
              <option value="DROPS">Drops</option>
              <option value="INHALER">Inhaler</option>
              <option value="SUSPENSION">Suspension</option>
              <option value="GEL">Gel</option>
              <option value="POWDER">Powder</option>
              <option value="SOLUTION">Solution</option>
            </select>
          </div>

          {/* Prescription Classification Filter */}
          <div>
            <select
              value={prescriptionType}
              onChange={(e) => {
                setPrescriptionType(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Classifications</option>
              <option value="RX">Prescription Required (Rx)</option>
              <option value="OTC">Over-the-Counter (OTC)</option>
              <option value="NARCOTIC">Schedule II Narcotic</option>
            </select>
          </div>

          {/* Status & Reset */}
          <div className="flex items-center gap-2">
            <select
              value={isActive}
              onChange={(e) => {
                setIsActive(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Statuses</option>
              <option value="true">Active in POS</option>
              <option value="false">Inactive / Archived</option>
            </select>

            {(search || categoryId || brandName || dosageForm || prescriptionType || isActive) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleResetFilters}
                className="p-2 flex-shrink-0"
                title="Reset Filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Pure Medicine Master Catalog Table (Without Price & Stock) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 select-none">
              <tr>
                <th
                  onClick={() => handleSort('skuCode')}
                  className="px-4 py-3 cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Code</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('brandName')}
                  className="px-4 py-3 cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  <div className="flex items-center gap-1">
                    <span>Brand &amp; Name</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="px-4 py-3">Generic Molecule</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Strength &amp; Form</th>
                <th className="px-4 py-3">Barcode</th>
                <th className="px-4 py-3">Packaging &amp; Units</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                    Loading medicine master catalog...
                  </td>
                </tr>
              ) : medicines.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                    <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">No medicines found</p>
                    <p className="text-[11px] text-slate-400">Try adjusting your search criteria or add a new medicine.</p>
                  </td>
                </tr>
              ) : (
                medicines.map((med: any) => (
                  <tr
                    key={med.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {/* 1. Code (SKU) */}
                    <td className="px-4 py-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {med.skuCode}
                    </td>

                    {/* 2. Brand & Name */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {med.imageUrl ? (
                          <img
                            src={med.imageUrl}
                            alt={med.brandName}
                            className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 flex-shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center flex-shrink-0">
                            <Pill className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span className="truncate">{med.brandName}</span>
                            {med.prescriptionRequired && (
                              <span className="text-[9px] px-1 py-0.2 rounded font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 flex-shrink-0">
                                Rx
                              </span>
                            )}
                            {med.isNarcotic && (
                              <span className="text-[9px] px-1 py-0.2 rounded font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800 flex-shrink-0">
                                Narcotic
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 block truncate max-w-[150px]">
                            {med.packSize || med.baseUnit}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* 3. Generic Molecule */}
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 font-medium truncate max-w-[160px]">
                      {med.name}
                    </td>

                    {/* 4. Category */}
                    <td className="px-4 py-3 text-slate-500 text-[11px]">
                      <div>{med.category?.name || '-'}</div>
                      {med.subCategory && (
                        <span className="text-[10px] text-slate-400 block">{med.subCategory}</span>
                      )}
                    </td>

                    {/* 5. Strength & Form */}
                    <td className="px-4 py-3">
                      <Badge variant="neutral">
                        {med.strength} • {med.dosageForm}
                      </Badge>
                    </td>

                    {/* 6. Barcode */}
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {med.barcode || '-'}
                    </td>

                    {/* 7. Packaging & Units */}
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 text-[11px]">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {med.baseUnit}
                      </div>
                      <span className="text-[10px] text-slate-400 block">
                        {med.packSize || 'Standard'}
                      </span>
                    </td>

                    {/* 8. Status */}
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(med)}
                        className="focus:outline-none"
                        title="Click to toggle Active status in POS"
                      >
                        <Badge variant={med.isActive ? 'success' : 'neutral'}>
                          {med.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </button>
                    </td>

                    {/* 9. Actions */}
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1 text-slate-400">
                        <button
                          type="button"
                          onClick={() => setViewingMedicine(med)}
                          className="p-1.5 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-lg transition-colors"
                          title="View Full Medicine Master Specifications"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingMedicine(med);
                            setIsAddModalOpen(true);
                          }}
                          className="p-1.5 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors"
                          title="Edit Medicine Master"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setBatchesMedicine(med)}
                          className="p-1.5 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors"
                          title="View Batches, Stock & Prices"
                        >
                          <Layers className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setHistoryMedicine(med)}
                          className="p-1.5 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-lg transition-colors"
                          title="View Stock Movement Audit History"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(med)}
                          className="p-1.5 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                          title="Archive / Deactivate Medicine"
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

        {/* Pagination Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          <div>
            Showing <strong className="text-slate-800 dark:text-slate-200">{medicines.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> items registered
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span>Rows per page:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <span className="px-2 font-mono">
                Page {pagination.page} of {pagination.totalPages || 1}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {isAddModalOpen && (
        <AddMedicineModal
          isOpen={isAddModalOpen}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingMedicine(null);
          }}
          onSuccess={() => {
            refetch();
          }}
          categories={categories}
          generics={generics}
          manufacturers={manufacturers}
          suppliers={suppliers}
          editingMedicine={editingMedicine}
        />
      )}

      {viewingMedicine && (
        <ViewMedicineModal
          isOpen={!!viewingMedicine}
          onClose={() => setViewingMedicine(null)}
          medicine={viewingMedicine}
          onEdit={(med) => {
            setViewingMedicine(null);
            setEditingMedicine(med);
            setIsAddModalOpen(true);
          }}
          onToggleActive={(med) => {
            handleToggleActive(med);
            setViewingMedicine(null);
          }}
          onViewBatches={(med) => {
            setViewingMedicine(null);
            setBatchesMedicine(med);
          }}
        />
      )}

      {batchesMedicine && (
        <MedicineBatchesModal
          isOpen={!!batchesMedicine}
          onClose={() => setBatchesMedicine(null)}
          medicine={batchesMedicine}
        />
      )}

      {historyMedicine && (
        <MedicineStockHistoryModal
          isOpen={!!historyMedicine}
          onClose={() => setHistoryMedicine(null)}
          medicine={historyMedicine}
        />
      )}

      {isBulkImportOpen && (
        <BulkImportModal
          isOpen={isBulkImportOpen}
          onClose={() => setIsBulkImportOpen(false)}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      {isBrandsGenericsOpen && (
        <BrandsGenericsModal
          isOpen={isBrandsGenericsOpen}
          onClose={() => setIsBrandsGenericsOpen(false)}
          onSelectBrandFilter={(b) => {
            setBrandName(b);
            setPage(1);
          }}
        />
      )}

      {isMfgSuppOpen && (
        <ManufacturersSuppliersModal
          isOpen={isMfgSuppOpen}
          onClose={() => setIsMfgSuppOpen(false)}
        />
      )}
    </div>
  );
};
