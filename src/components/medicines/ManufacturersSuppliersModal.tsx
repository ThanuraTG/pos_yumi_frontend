import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Factory,
  Truck,
  Search,
  Plus,
  Trash2,
  Edit2,
  Phone,
  Globe,
  ExternalLink,
  ShieldCheck,
  Building2
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Badge } from '../common/Badge';
import { apiClient } from '../../services/api.client';
import { toast } from '../../stores/useToastStore';
import { confirmModal } from '../../stores/useConfirmStore';
import { Link } from 'react-router-dom';
import { ENV } from '../../config/env';

interface ManufacturersSuppliersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ManufacturersSuppliersModal: React.FC<ManufacturersSuppliersModalProps> = ({
  isOpen,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'manufacturers' | 'suppliers'>('manufacturers');
  const [mfgSearch, setMfgSearch] = useState('');
  const [suppSearch, setSuppSearch] = useState('');

  // Manufacturer form state
  const [isAddingMfg, setIsAddingMfg] = useState(false);
  const [editingMfgId, setEditingMfgId] = useState<string | null>(null);
  const [mfgName, setMfgName] = useState('');
  const [mfgCountry, setMfgCountry] = useState('Sri Lanka');
  const [mfgPhone, setMfgPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // 1. Fetch Manufacturers
  const { data: manufacturers = [], isLoading: isMfgLoading } = useQuery({
    queryKey: ['medicine-meta-manufacturers'],
    queryFn: async () => (await apiClient.get<any[]>('/medicines/meta/manufacturers')) || [],
    enabled: isOpen
  });

  // 2. Fetch Suppliers
  const { data: suppliers = [], isLoading: isSuppLoading } = useQuery({
    queryKey: ['medicine-meta-suppliers'],
    queryFn: async () => (await apiClient.get<any[]>('/medicines/meta/suppliers')) || [],
    enabled: isOpen
  });

  // Save Manufacturer Mutation
  const saveMfgMutation = useMutation({
    mutationFn: async () => {
      if (!mfgName.trim()) {
        throw new Error('Manufacturer company name is required');
      }
      if (editingMfgId) {
        return await apiClient.patch(`/medicines/meta/manufacturers/${editingMfgId}`, {
          name: mfgName.trim(),
          country: mfgCountry.trim() || undefined,
          contactPhone: mfgPhone.trim() || undefined
        });
      } else {
        return await apiClient.post('/medicines/meta/manufacturers', {
          name: mfgName.trim(),
          country: mfgCountry.trim() || undefined,
          contactPhone: mfgPhone.trim() || undefined
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicine-meta-manufacturers'] });
      resetMfgForm();
    },
    onError: (err: any) => {
      setFormError(err.response?.data?.message || err.message || 'Failed to save manufacturer');
    }
  });

  // Delete Manufacturer Mutation
  const deleteMfgMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiClient.delete(`/medicines/meta/manufacturers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicine-meta-manufacturers'] });
      toast.success('Manufacturer deleted successfully');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to delete manufacturer');
    }
  });

  const resetMfgForm = () => {
    setIsAddingMfg(false);
    setEditingMfgId(null);
    setMfgName('');
    setMfgCountry('Sri Lanka');
    setMfgPhone('');
    setFormError(null);
  };

  const handleEditMfg = (m: any) => {
    setEditingMfgId(m.id);
    setMfgName(m.name);
    setMfgCountry(m.country || 'Sri Lanka');
    setMfgPhone(m.contactPhone || '');
    setIsAddingMfg(true);
    setFormError(null);
  };

  const filteredMfgs = manufacturers.filter(
    (m: any) =>
      (m.name || '').toLowerCase().includes(mfgSearch.toLowerCase()) ||
      (m.country || '').toLowerCase().includes(mfgSearch.toLowerCase())
  );

  const filteredSuppliers = suppliers.filter(
    (s: any) =>
      (s.name || '').toLowerCase().includes(suppSearch.toLowerCase()) ||
      (s.code || '').toLowerCase().includes(suppSearch.toLowerCase())
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        resetMfgForm();
        onClose();
      }}
      title="Manufacturer & Supplier Management"
      maxWidth="xl"
    >
      <div className="space-y-4">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            onClick={() => {
              setActiveTab('manufacturers');
              resetMfgForm();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'manufacturers'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Factory className="w-3.5 h-3.5" />
            <span>Manufacturers ({manufacturers.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('suppliers');
              resetMfgForm();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'suppliers'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Suppliers ({suppliers.length})</span>
          </button>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* TAB 1: MANUFACTURER MANAGEMENT                                */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'manufacturers' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={mfgSearch}
                  onChange={(e) => setMfgSearch(e.target.value)}
                  placeholder="Search manufacturer..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {!isAddingMfg && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    resetMfgForm();
                    setIsAddingMfg(true);
                  }}
                  className="gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Manufacturer</span>
                </Button>
              )}
            </div>

            {/* Inline Add / Edit Form */}
            {isAddingMfg && (
              <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Factory className="w-4 h-4 text-emerald-600" />
                  <span>{editingMfgId ? 'Edit Manufacturer Company' : 'Add New Pharmaceutical Manufacturer'}</span>
                </h4>

                {formError && (
                  <p className="text-xs text-rose-600 font-semibold">{formError}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    label="Manufacturer Company Name *"
                    placeholder="e.g. State Pharmaceuticals Manufacturing Corporation (SPMC)"
                    value={mfgName}
                    onChange={(e) => setMfgName(e.target.value)}
                    className="sm:col-span-1"
                  />
                  <Input
                    label="Country of Origin"
                    placeholder="e.g. Sri Lanka, India, UK"
                    value={mfgCountry}
                    onChange={(e) => setMfgCountry(e.target.value)}
                  />
                  <Input
                    label="Contact Phone"
                    placeholder={`e.g. ${ENV.PHARMACY_PHONE}`}
                    value={mfgPhone}
                    onChange={(e) => setMfgPhone(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={resetMfgForm}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => saveMfgMutation.mutate()}
                    disabled={saveMfgMutation.isPending}
                  >
                    {saveMfgMutation.isPending ? 'Saving...' : editingMfgId ? 'Update Manufacturer' : 'Save Manufacturer'}
                  </Button>
                </div>
              </div>
            )}

            {/* Manufacturers Table */}
            <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold uppercase sticky top-0 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Manufacturer Name</th>
                    <th className="px-4 py-3">Country</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isMfgLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Loading manufacturers...
                      </td>
                    </tr>
                  ) : filteredMfgs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No manufacturers found.
                      </td>
                    </tr>
                  ) : (
                    filteredMfgs.map((m: any) => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{m.name}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <Globe className="w-3 h-3 text-slate-400" />
                          <span>{m.country || 'Sri Lanka'}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {m.contactPhone ? (
                            <span className="flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{m.contactPhone}</span>
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge variant={m.isActive !== false ? 'success' : 'neutral'}>
                            {m.isActive !== false ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEditMfg(m)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={async () => {
                                const confirmed = await confirmModal({
                                  title: 'Delete Manufacturer',
                                  message: `Are you sure you want to delete manufacturer "${m.name}"?`,
                                  confirmText: 'Delete Manufacturer',
                                  cancelText: 'Cancel',
                                  type: 'danger'
                                });
                                if (confirmed) {
                                  deleteMfgMutation.mutate(m.id);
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
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: SUPPLIER MANAGEMENT                                    */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'suppliers' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={suppSearch}
                  onChange={(e) => setSuppSearch(e.target.value)}
                  placeholder="Search supplier..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <Link
                to="/purchases/grn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-50 dark:bg-sky-950/40 text-sky-600 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-all"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Go to Procurement (GRN) &rarr;</span>
              </Link>
            </div>

            {/* Suppliers Table */}
            <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold uppercase sticky top-0 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Supplier Name</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Contact Person</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Payment Terms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isSuppLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Loading suppliers...
                      </td>
                    </tr>
                  ) : filteredSuppliers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No suppliers registered yet.
                      </td>
                    </tr>
                  ) : (
                    filteredSuppliers.map((s: any) => (
                      <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Truck className="w-3.5 h-3.5 text-sky-600" />
                          <span>{s.name}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                          {s.code || '-'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          {s.contactPerson || '-'}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500">
                          {s.phone || '-'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-medium">
                          {s.paymentTerms || '30 Days Net'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
