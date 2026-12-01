import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Tag,
  Dna,
  Search,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  FolderTree,
  Filter
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Badge } from '../common/Badge';
import { apiClient } from '../../services/api.client';
import { toast } from '../../stores/useToastStore';
import { confirmModal } from '../../stores/useConfirmStore';

interface BrandsGenericsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectBrandFilter?: (brandName: string) => void;
}

export const BrandsGenericsModal: React.FC<BrandsGenericsModalProps> = ({
  isOpen,
  onClose,
  onSelectBrandFilter
}) => {
  const [activeTab, setActiveTab] = useState<'brands' | 'generics'>('brands');
  const [brandSearch, setBrandSearch] = useState('');
  const [genericSearch, setGenericSearch] = useState('');

  // Generic molecule form state
  const [isAddingGeneric, setIsAddingGeneric] = useState(false);
  const [editingGenericId, setEditingGenericId] = useState<string | null>(null);
  const [genericName, setGenericName] = useState('');
  const [therapeuticClass, setTherapeuticClass] = useState('');
  const [genericNotes, setGenericNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // 1. Fetch Brands
  const { data: brands = [], isLoading: isBrandsLoading } = useQuery({
    queryKey: ['medicine-meta-brands'],
    queryFn: async () => (await apiClient.get<any[]>('/medicines/meta/brands')) || [],
    enabled: isOpen
  });

  // 2. Fetch Generics
  const { data: generics = [], isLoading: isGenericsLoading } = useQuery({
    queryKey: ['medicine-meta-generics'],
    queryFn: async () => (await apiClient.get<any[]>('/medicines/meta/generics')) || [],
    enabled: isOpen
  });

  // Add / Edit Generic Mutation
  const saveGenericMutation = useMutation({
    mutationFn: async () => {
      if (!genericName.trim()) {
        throw new Error('Generic molecule chemical name is required');
      }
      if (editingGenericId) {
        return await apiClient.patch(`/medicines/meta/generics/${editingGenericId}`, {
          name: genericName.trim(),
          therapeuticClass: therapeuticClass.trim() || undefined,
          notes: genericNotes.trim() || undefined
        });
      } else {
        return await apiClient.post('/medicines/meta/generics', {
          name: genericName.trim(),
          therapeuticClass: therapeuticClass.trim() || undefined,
          notes: genericNotes.trim() || undefined
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicine-meta-generics'] });
      resetGenericForm();
    },
    onError: (err: any) => {
      setFormError(err.response?.data?.message || err.message || 'Failed to save generic molecule');
    }
  });

  // Delete Generic Mutation
  const deleteGenericMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiClient.delete(`/medicines/meta/generics/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicine-meta-generics'] });
      toast.success('Generic molecule deleted successfully');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Failed to delete generic molecule');
    }
  });

  const resetGenericForm = () => {
    setIsAddingGeneric(false);
    setEditingGenericId(null);
    setGenericName('');
    setTherapeuticClass('');
    setGenericNotes('');
    setFormError(null);
  };

  const handleEditGeneric = (g: any) => {
    setEditingGenericId(g.id);
    setGenericName(g.name);
    setTherapeuticClass(g.therapeuticClass || '');
    setGenericNotes(g.notes || '');
    setIsAddingGeneric(true);
    setFormError(null);
  };

  // Filtered lists
  const filteredBrands = brands.filter((b: any) =>
    (b.brandName || '').toLowerCase().includes(brandSearch.toLowerCase())
  );

  const filteredGenerics = generics.filter(
    (g: any) =>
      (g.name || '').toLowerCase().includes(genericSearch.toLowerCase()) ||
      (g.therapeuticClass || '').toLowerCase().includes(genericSearch.toLowerCase())
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        resetGenericForm();
        onClose();
      }}
      title="Brand & Generic Molecule Management"
      maxWidth="xl"
    >
      <div className="space-y-4">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            onClick={() => {
              setActiveTab('brands');
              resetGenericForm();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'brands'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Medicine Brands ({brands.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('generics');
              resetGenericForm();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'generics'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Dna className="w-3.5 h-3.5" />
            <span>Generic Names ({generics.length})</span>
          </button>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* TAB 1: MEDICINE BRAND MANAGEMENT                              */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'brands' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                  placeholder="Search brand name..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <p className="text-xs text-slate-400">
                Click "Filter in Catalog" on any brand to quickly view its active medicines.
              </p>
            </div>

            <div className="max-h-96 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold uppercase sticky top-0 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Brand Commercial Name</th>
                    <th className="px-4 py-3 text-center">Active Products</th>
                    <th className="px-4 py-3 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isBrandsLoading ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                        Loading brands...
                      </td>
                    </tr>
                  ) : filteredBrands.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                        No brands found matching "{brandSearch}".
                      </td>
                    </tr>
                  ) : (
                    filteredBrands.map((b: any, index: number) => (
                      <tr key={index} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{b.brandName}</span>
                        </td>
                        <td className="px-4 py-3 text-center font-mono">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {b.count} SKUs
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              if (onSelectBrandFilter) {
                                onSelectBrandFilter(b.brandName);
                                onClose();
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all"
                          >
                            <Filter className="w-3 h-3" />
                            <span>Filter in Catalog</span>
                          </button>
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
        {/* TAB 2: GENERIC CHEMICAL NAME MANAGEMENT                       */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'generics' && (
          <div className="space-y-4">
            {/* Header + Add button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={genericSearch}
                  onChange={(e) => setGenericSearch(e.target.value)}
                  placeholder="Search generic chemical molecule..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {!isAddingGeneric && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    resetGenericForm();
                    setIsAddingGeneric(true);
                  }}
                  className="gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Generic Molecule</span>
                </Button>
              )}
            </div>

            {/* Inline Add / Edit Form */}
            {isAddingGeneric && (
              <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Dna className="w-4 h-4 text-emerald-600" />
                  <span>{editingGenericId ? 'Edit Generic Molecule' : 'Add New Generic Molecule'}</span>
                </h4>

                {formError && (
                  <p className="text-xs text-rose-600 font-semibold">{formError}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Generic / Chemical Molecule Name *"
                    placeholder="e.g. Paracetamol, Amoxicillin"
                    value={genericName}
                    onChange={(e) => setGenericName(e.target.value)}
                  />
                  <Input
                    label="Therapeutic Pharmacological Class"
                    placeholder="e.g. Analgesic, Beta-lactam antibiotic"
                    value={therapeuticClass}
                    onChange={(e) => setTherapeuticClass(e.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Clinical Notes / Pharmacological Description
                    </label>
                    <textarea
                      value={genericNotes}
                      onChange={(e) => setGenericNotes(e.target.value)}
                      placeholder="Mechanism of action, indications, or warnings..."
                      rows={2}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={resetGenericForm}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => saveGenericMutation.mutate()}
                    disabled={saveGenericMutation.isPending}
                  >
                    {saveGenericMutation.isPending ? 'Saving...' : editingGenericId ? 'Update Generic' : 'Save Generic'}
                  </Button>
                </div>
              </div>
            )}

            {/* Generics Table */}
            <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold uppercase sticky top-0 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Generic Chemical Name</th>
                    <th className="px-4 py-3">Therapeutic Class</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isGenericsLoading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                        Loading generic molecules...
                      </td>
                    </tr>
                  ) : filteredGenerics.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                        No generic molecules found.
                      </td>
                    </tr>
                  ) : (
                    filteredGenerics.map((g: any) => (
                      <tr key={g.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          {g.name}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          {g.therapeuticClass || '-'}
                        </td>
                        <td className="px-4 py-3 text-slate-500 max-w-xs truncate">
                          {g.notes || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEditGeneric(g)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={async () => {
                                const confirmed = await confirmModal({
                                  title: 'Delete Generic Molecule',
                                  message: `Are you sure you want to delete generic molecule "${g.name}"?`,
                                  confirmText: 'Delete Molecule',
                                  cancelText: 'Cancel',
                                  type: 'danger'
                                });
                                if (confirmed) {
                                  deleteGenericMutation.mutate(g.id);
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
      </div>
    </Modal>
  );
};
