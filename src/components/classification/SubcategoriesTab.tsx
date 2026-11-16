import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  FolderGit2,
  AlertTriangle,
  FolderTree
} from 'lucide-react';
import {
  classificationService,
  SubCategoryItem,
  CategoryItem
} from '../../services/classification.service';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { toast } from '../../stores/useToastStore';

export const SubcategoriesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [filterActive, setFilterActive] = useState<string>('');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSubcategory, setEditingSubcategory] = useState<SubCategoryItem | null>(null);
  const [deletingSubcategory, setDeletingSubcategory] = useState<SubCategoryItem | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    categoryId: '',
    name: '',
    code: '',
    description: '',
    isActive: true
  });
  const [formError, setFormError] = useState('');

  // Fetch categories for parent selection
  const { data: categories = [] } = useQuery({
    queryKey: ['classification-categories-all'],
    queryFn: () => classificationService.getCategories(undefined, true)
  });

  // Fetch subcategories
  const { data: subcategories = [], isLoading } = useQuery({
    queryKey: ['classification-subcategories', selectedCategory, search, filterActive],
    queryFn: () => {
      const activeBool = filterActive !== '' ? filterActive === 'true' : undefined;
      return classificationService.getSubcategories(selectedCategory || undefined, search, activeBool);
    }
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => classificationService.createSubcategory(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-subcategories'] });
      queryClient.invalidateQueries({ queryKey: ['classification-categories'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setIsAddModalOpen(false);
      resetForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to create subcategory')
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof formData> }) =>
      classificationService.updateSubcategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-subcategories'] });
      queryClient.invalidateQueries({ queryKey: ['classification-categories'] });
      queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
      setEditingSubcategory(null);
      resetForm();
    },
    onError: (err: any) => setFormError(err.message || 'Failed to update subcategory')
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => classificationService.toggleSubcategoryActive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-subcategories'] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => classificationService.deleteSubcategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classification-subcategories'] });
      queryClient.invalidateQueries({ queryKey: ['classification-categories'] });
      setDeletingSubcategory(null);
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete subcategory')
  });

  const resetForm = () => {
    setFormData({
      categoryId: selectedCategory || (categories[0]?.id || ''),
      name: '',
      code: '',
      description: '',
      isActive: true
    });
    setFormError('');
  };

  const handleOpenEdit = (sub: SubCategoryItem) => {
    setEditingSubcategory(sub);
    setFormData({
      categoryId: sub.categoryId,
      name: sub.name,
      code: sub.code,
      description: sub.description || '',
      isActive: sub.isActive
    });
    setFormError('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.categoryId) {
      setFormError('Parent Category is required');
      return;
    }
    if (!formData.name.trim()) {
      setFormError('Subcategory name is required');
      return;
    }

    if (editingSubcategory) {
      updateMutation.mutate({
        id: editingSubcategory.id,
        data: {
          name: formData.name.trim(),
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
      {/* Filter and Action Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto flex-1">
          {/* Parent Category Filter */}
          <div className="min-w-[200px]">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
            >
              <option value="">All Parent Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subcategory or code..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Status Filter */}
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
          className="gap-1.5 w-full md:w-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Subcategory</span>
        </Button>
      </div>

      {/* Subcategories Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-semibold">
                <th className="py-3 px-4">Subcategory Name</th>
                <th className="py-3 px-4">Parent Category</th>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-center">Medicines</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">Loading subcategories...</td>
                </tr>
              ) : subcategories.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No subcategories found. Click &quot;Add Subcategory&quot; to configure one.
                  </td>
                </tr>
              ) : (
                subcategories.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <FolderGit2 className="w-4 h-4 text-emerald-600" />
                      <span>{sub.name}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                        <FolderTree className="w-3 h-3" />
                        <span>{sub.category?.name || 'Category'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{sub.code}</td>
                    <td className="py-3 px-4 max-w-xs truncate text-slate-500" title={sub.description}>
                      {sub.description || '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {sub.medicineCount || 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => toggleMutation.mutate(sub.id)}
                        className="focus:outline-none"
                        title="Click to toggle status"
                      >
                        {sub.isActive ? (
                          <Badge variant="success" className="cursor-pointer">Active</Badge>
                        ) : (
                          <Badge variant="danger" className="cursor-pointer">Inactive</Badge>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(sub)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit Subcategory"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingSubcategory(sub)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete Subcategory"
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

      {/* Add / Edit Subcategory Modal */}
      {(isAddModalOpen || editingSubcategory) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderGit2 className="w-5 h-5 text-emerald-600" />
              <span>{editingSubcategory ? 'Edit Subcategory' : 'Add New Subcategory'}</span>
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
                  Parent Category *
                </label>
                <select
                  required
                  disabled={Boolean(editingSubcategory)}
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  <option value="">Select Parent Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subcategory Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Penicillins, NSAIDs, Bronchodilators"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {!editingSubcategory && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Subcategory Code (Auto-generated if empty)
                  </label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. ANTIBIOTICS_PEN"
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Examples
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Examples: Amoxicillin, Ampicillin, etc."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="subcategoryActiveSwitch"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500"
                />
                <label htmlFor="subcategoryActiveSwitch" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Subcategory is Active
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingSubcategory(null);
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
                  {editingSubcategory ? 'Save Changes' : 'Create Subcategory'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Deactivate Safety Dialog */}
      {deletingSubcategory && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-2xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Subcategory</h3>
            </div>

            {deletingSubcategory.medicineCount && deletingSubcategory.medicineCount > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Subcategory <strong className="text-slate-900 dark:text-white">&quot;{deletingSubcategory.name}&quot;</strong> is
                  assigned to <span className="font-bold text-rose-600">{deletingSubcategory.medicineCount} active medicine(s)</span>.
                </p>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl text-xs text-amber-700 dark:text-amber-300">
                  Direct deletion is prevented to protect pharmaceutical audit records. You can deactivate this subcategory instead.
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={() => setDeletingSubcategory(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="outline"
                    className="border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                    size="sm"
                    onClick={() => {
                      toggleMutation.mutate(deletingSubcategory.id);
                      setDeletingSubcategory(null);
                    }}
                  >
                    Deactivate Subcategory
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Are you sure you want to permanently delete subcategory <strong className="text-slate-900 dark:text-white">&quot;{deletingSubcategory.name}&quot;</strong>?
                </p>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={() => setDeletingSubcategory(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    isLoading={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(deletingSubcategory.id)}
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
