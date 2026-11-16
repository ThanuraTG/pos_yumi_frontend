import { apiClient } from './api.client';

export interface CategoryItem {
  id: string;
  name: string;
  code: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
  medicineCount?: number;
  subcategoryCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubCategoryItem {
  id: string;
  categoryId: string;
  name: string;
  code: string;
  description?: string;
  isActive: boolean;
  category?: {
    id: string;
    name: string;
    code: string;
  };
  medicineCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DosageFormItem {
  id: string;
  name: string;
  categoryGroup: string;
  description?: string;
  isActive: boolean;
  medicineCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SellingUnitItem {
  id: string;
  name: string;
  abbreviation: string;
  unitType: 'COUNT' | 'VOLUME' | 'WEIGHT' | 'PACKAGING' | string;
  allowDecimals: boolean;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseUnitItem {
  id: string;
  name: string;
  abbreviation: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MedicinePackagingItem {
  id: string;
  medicineId: string;
  purchaseUnitId?: string;
  purchaseUnitName: string;
  packSize: string;
  conversionFactor: number;
  baseUnitName: string;
  sellingUnitId?: string;
  sellingUnitName: string;
  isDefault: boolean;
  notes?: string;
}

export interface MasterMetaResponse {
  categories: { id: string; name: string; code: string; description?: string }[];
  subcategories: { id: string; categoryId: string; name: string; code: string }[];
  dosageForms: { id: string; name: string; categoryGroup: string }[];
  dosageFormGroups: string[];
  sellingUnits: { id: string; name: string; abbreviation: string; unitType: string; allowDecimals: boolean }[];
  purchaseUnits: { id: string; name: string; abbreviation: string }[];
}

export const classificationService = {
  // Aggregate Meta
  getAllMasterMeta: (): Promise<MasterMetaResponse> =>
    apiClient.get('/medicines/classification/meta'),

  // Categories
  getCategories: (search?: string, isActive?: boolean): Promise<CategoryItem[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (isActive !== undefined) params.append('isActive', String(isActive));
    return apiClient.get(`/medicines/classification/categories?${params.toString()}`);
  },

  getCategoryById: (id: string): Promise<CategoryItem> =>
    apiClient.get(`/medicines/classification/categories/${id}`),

  createCategory: (data: {
    name: string;
    code?: string;
    description?: string;
    imageUrl?: string;
    isActive?: boolean;
  }): Promise<CategoryItem> => apiClient.post('/medicines/classification/categories', data),

  updateCategory: (
    id: string,
    data: { name?: string; description?: string; imageUrl?: string; isActive?: boolean }
  ): Promise<CategoryItem> => apiClient.put(`/medicines/classification/categories/${id}`, data),

  toggleCategoryActive: (id: string): Promise<CategoryItem> =>
    apiClient.patch(`/medicines/classification/categories/${id}/toggle`),

  deleteCategory: (id: string): Promise<{ success: boolean; message: string }> =>
    apiClient.delete(`/medicines/classification/categories/${id}`),

  // Subcategories
  getSubcategories: (
    categoryId?: string,
    search?: string,
    isActive?: boolean
  ): Promise<SubCategoryItem[]> => {
    const params = new URLSearchParams();
    if (categoryId) params.append('categoryId', categoryId);
    if (search) params.append('search', search);
    if (isActive !== undefined) params.append('isActive', String(isActive));
    return apiClient.get(`/medicines/classification/subcategories?${params.toString()}`);
  },

  createSubcategory: (data: {
    categoryId: string;
    name: string;
    code?: string;
    description?: string;
    isActive?: boolean;
  }): Promise<SubCategoryItem> => apiClient.post('/medicines/classification/subcategories', data),

  updateSubcategory: (
    id: string,
    data: { name?: string; description?: string; isActive?: boolean }
  ): Promise<SubCategoryItem> => apiClient.put(`/medicines/classification/subcategories/${id}`, data),

  toggleSubcategoryActive: (id: string): Promise<SubCategoryItem> =>
    apiClient.patch(`/medicines/classification/subcategories/${id}/toggle`),

  deleteSubcategory: (id: string): Promise<{ success: boolean; message: string }> =>
    apiClient.delete(`/medicines/classification/subcategories/${id}`),

  // Dosage Forms
  getDosageForms: (
    group?: string,
    search?: string,
    isActive?: boolean
  ): Promise<DosageFormItem[]> => {
    const params = new URLSearchParams();
    if (group) params.append('group', group);
    if (search) params.append('search', search);
    if (isActive !== undefined) params.append('isActive', String(isActive));
    return apiClient.get(`/medicines/classification/dosage-forms?${params.toString()}`);
  },

  createDosageForm: (data: {
    name: string;
    categoryGroup: string;
    description?: string;
    isActive?: boolean;
  }): Promise<DosageFormItem> => apiClient.post('/medicines/classification/dosage-forms', data),

  updateDosageForm: (
    id: string,
    data: { name?: string; categoryGroup?: string; description?: string; isActive?: boolean }
  ): Promise<DosageFormItem> => apiClient.put(`/medicines/classification/dosage-forms/${id}`, data),

  toggleDosageFormActive: (id: string): Promise<DosageFormItem> =>
    apiClient.patch(`/medicines/classification/dosage-forms/${id}/toggle`),

  deleteDosageForm: (id: string): Promise<{ success: boolean; message: string }> =>
    apiClient.delete(`/medicines/classification/dosage-forms/${id}`),

  // Selling Units
  getSellingUnits: (
    search?: string,
    type?: string,
    isActive?: boolean
  ): Promise<SellingUnitItem[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (type) params.append('type', type);
    if (isActive !== undefined) params.append('isActive', String(isActive));
    return apiClient.get(`/medicines/classification/units/selling?${params.toString()}`);
  },

  createSellingUnit: (data: {
    name: string;
    abbreviation: string;
    unitType?: string;
    allowDecimals?: boolean;
    description?: string;
    isActive?: boolean;
  }): Promise<SellingUnitItem> => apiClient.post('/medicines/classification/units/selling', data),

  updateSellingUnit: (
    id: string,
    data: {
      name?: string;
      abbreviation?: string;
      unitType?: string;
      allowDecimals?: boolean;
      description?: string;
      isActive?: boolean;
    }
  ): Promise<SellingUnitItem> => apiClient.put(`/medicines/classification/units/selling/${id}`, data),

  toggleSellingUnitActive: (id: string): Promise<SellingUnitItem> =>
    apiClient.patch(`/medicines/classification/units/selling/${id}/toggle`),

  deleteSellingUnit: (id: string): Promise<{ success: boolean; message: string }> =>
    apiClient.delete(`/medicines/classification/units/selling/${id}`),

  // Purchase Units
  getPurchaseUnits: (search?: string, isActive?: boolean): Promise<PurchaseUnitItem[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (isActive !== undefined) params.append('isActive', String(isActive));
    return apiClient.get(`/medicines/classification/units/purchase?${params.toString()}`);
  },

  createPurchaseUnit: (data: {
    name: string;
    abbreviation: string;
    description?: string;
    isActive?: boolean;
  }): Promise<PurchaseUnitItem> => apiClient.post('/medicines/classification/units/purchase', data),

  updatePurchaseUnit: (
    id: string,
    data: { name?: string; abbreviation?: string; description?: string; isActive?: boolean }
  ): Promise<PurchaseUnitItem> => apiClient.put(`/medicines/classification/units/purchase/${id}`, data),

  togglePurchaseUnitActive: (id: string): Promise<PurchaseUnitItem> =>
    apiClient.patch(`/medicines/classification/units/purchase/${id}/toggle`),

  deletePurchaseUnit: (id: string): Promise<{ success: boolean; message: string }> =>
    apiClient.delete(`/medicines/classification/units/purchase/${id}`),

  // Packaging Conversions
  getMedicinePackaging: (medicineId: string): Promise<MedicinePackagingItem[]> =>
    apiClient.get(`/medicines/classification/packaging/${medicineId}`),

  saveMedicinePackaging: (
    medicineId: string,
    data: {
      purchaseUnitName: string;
      packSize: string;
      conversionFactor: number;
      baseUnitName: string;
      sellingUnitName?: string;
      isDefault?: boolean;
      notes?: string;
    }
  ): Promise<MedicinePackagingItem> =>
    apiClient.post(`/medicines/classification/packaging/${medicineId}`, data),

  deleteMedicinePackaging: (id: string): Promise<{ success: boolean; message: string }> =>
    apiClient.delete(`/medicines/classification/packaging/item/${id}`)
};

