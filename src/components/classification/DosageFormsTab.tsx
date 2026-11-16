import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Layers,
  AlertTriangle,
  Beaker
} from 'lucide-react';
import { classificationService, DosageFormItem } from '../../services/classification.service';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { toast } from '../../stores/useToastStore';

const DOSAGE_FORM_GROUPS = [
  'Solid Forms',
  'Liquid Forms',
  'Topical Forms',
  'Inhalation Forms',
  'Injectable Forms',
  'Ophthalmic & Otic Forms',
  'Rectal & Vaginal Forms',
  'Other Forms'
];

export const DosageFormsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedGroup, setSelectedGroup] = useState<string>('');
  const [search, setSearch] = useState('');
  const [filterActive, setFilterActive] = useState<string>('');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<DosageFormItem | null>(null);
  const [deletingForm, setDeletingForm] = useState<DosageFormItem | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    categoryGroup: DOSAGE_FORM_GROUPS[0],
    description: '',
    isActive: true
  });
  const [formError, setFormError] = useState('');

  // Fetch dosage forms
  const { data: dosageForms = [], isLoading } = useQuery({
    queryKey: ['classification-dosage-forms', selectedGroup, search, filterActive],
    queryFn: () => {
      const activeBool = filterActive !== '' ? filterActive === 'true' : undefined;
      return classificationService.getDosageForms(selectedGroup || undefined, search, activeBool);
    }
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => classificationService.createDosageForm(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-dosage-forms'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setIsAddModalOpen(false);
      resetForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to create dosage form')
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof formData> }) =>
      classificationService.updateDosageForm(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-dosage-forms'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setEditingForm(null);
      resetForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to update dosage form')
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => classificationService.toggleDosageFormActive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-dosage-forms'] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => classificationService.deleteDosageForm(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-dosage-forms'] });
      setDeletingForm(null);
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete dosage form')
  });

  const resetForm = () => {
    setFormData({
      name: '',
      categoryGroup: selectedGroup || DOSAGE_FORM_GROUPS[0],
      description: '',
      isActive: true
    });
    setFormError('');
  };

  const handleOpenEdit = (df: DosageFormItem) => {
    setEditingForm(df);
    setFormData({
      name: df.name,
      categoryGroup: df.categoryGroup,
      description: df.description || '',
      isActive: df.isActive
    });
    setFormError('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError('Dosage form name is required');
      return;
    }
    if (editingForm) {
      updateMutation.mutate({
        id: editingForm.id,
        data: {
          name: formData.name.trim(),
          categoryGroup: formData.categoryGroup,
          description: formData.description.trim() || undefined,
          isActive: formData.isActive
        }
      });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-6">
      {/* Group Pills Horizontal Scroll */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setSelectedGroup('')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
            selectedGroup === ''
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          All Form Groups
        </button>
        {DOSAGE_FORM_GROUPS.map((grp) => (
          <button
            key={grp}
            onClick={() => setSelectedGroup(grp)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              selectedGroup === grp
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {grp}
          </button>
        ))}
      </div>

      {/* Filter and Action Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dosage form..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={filterActive}
            onChange={(e) => setFilterActive(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            resetForm();
            setIsAddModalOpen(true);
          }}
          className="gap-1.5 w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Dosage Form</span>
        </Button>
      </div>

      {/* Dosage Forms Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-semibold">
                <th className="py-3 px-4">Dosage Form</th>
                <th className="py-3 px-4">Classification Group</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-center">Assigned Medicines</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">Loading dosage forms...</td>
                </tr>
              ) : dosageForms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No dosage forms found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                dosageForms.map((df) => (
                  <tr key={df.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Beaker className="w-4 h-4 text-emerald-600" />
                      <span>{df.name}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {df.categoryGroup}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-slate-500">
                      {df.description || '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {df.medicineCount || 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => toggleMutation.mutate(df.id)}
                        className="focus:outline-none"
                        title="Click to toggle status"
                      >
                        {df.isActive ? (
                          <Badge variant="success" className="cursor-pointer">Active</Badge>
                        ) : (
                          <Badge variant="danger" className="cursor-pointer">Inactive</Badge>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(df)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit Dosage Form"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingForm(df)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete Dosage Form"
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

      {/* Add / Edit Dosage Form Modal */}
      {(isAddModalOpen || editingForm) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Beaker className="w-5 h-5 text-emerald-600" />
              <span>{editingForm ? 'Edit Dosage Form' : 'Add New Dosage Form'}</span>
            </h3>

            {formError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dosage Form Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Sublingual Tablets, Oral Sprays"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Classification Group *
                </label>
                <select
                  required
                  value={formData.categoryGroup}
                  onChange={(e) => setFormData({ ...formData, categoryGroup: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  {DOSAGE_FORM_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Administration Note
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Clinical delivery route specifications..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="dosageActiveSwitch"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500"
                />
                <label htmlFor="dosageActiveSwitch" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Dosage Form is Active
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingForm(null);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  {editingForm ? 'Save Changes' : 'Create Dosage Form'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Deactivate Safety Dialog */}
      {deletingForm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-2xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Dosage Form</h3>
            </div>

            {deletingForm.medicineCount && deletingForm.medicineCount > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Dosage Form <strong className="text-slate-900 dark:text-white">&quot;{deletingForm.name}&quot;</strong> is
                  currently assigned to <span className="font-bold text-rose-600">{deletingForm.medicineCount} medicine(s)</span>.
                </p>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl text-xs text-amber-700 dark:text-amber-300">
                  Deletion of active dosage forms in use is restricted. You can deactivate this dosage form instead.
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={() => setDeletingForm(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="outline"
                    className="border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                    size="sm"
                    onClick={() => {
                      toggleMutation.mutate(deletingForm.id);
                      setDeletingForm(null);
                    }}
                  >
                    Deactivate Form
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Are you sure you want to permanently delete dosage form <strong className="text-slate-900 dark:text-white">&quot;{deletingForm.name}&quot;</strong>?
                </p>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={() => setDeletingForm(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    isLoading={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(deletingForm.id)}
                  >
                    Confirm Delete
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
