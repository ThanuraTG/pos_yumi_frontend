import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Pill,
  Info,
  Layers,
  Truck,
  Sparkles,
  Barcode,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Plus,
  Boxes,
  FolderTree,
  FolderGit2,
  Beaker,
  ShieldAlert,
  Thermometer,
  FileText,
  DollarSign,
  Image as ImageIcon
} from 'lucide-react';
import { apiClient } from '../../services/api.client';
import { classificationService } from '../../services/classification.service';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';
import { formatLocalDate } from '../../utils/date';
import { ENV } from '../../config/env';

interface AddMedicineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newMedicine?: any) => void;
  categories?: any[];
  generics?: any[];
  manufacturers?: any[];
  suppliers?: any[];
  editingMedicine?: any;
}

export const AddMedicineModal: React.FC<AddMedicineModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  categories,
  generics,
  manufacturers,
  suppliers,
  editingMedicine
}) => {
  const [activeTab, setActiveTab] = useState<'basic' | 'specs' | 'clinical' | 'media'>('basic');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Section 1: Basic Master Information
  const [name, setName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [skuCode, setSkuCode] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [manufacturerId, setManufacturerId] = useState('');
  const [genericId, setGenericId] = useState('');
  const [supplierId, setSupplierId] = useState('');

  // Section 2: Specifications & Packaging Units
  const [strength, setStrength] = useState('');
  const [dosageForm, setDosageForm] = useState('TABLET');
  const [dosageFormId, setDosageFormId] = useState('');
  const [composition, setComposition] = useState('');
  const [packSize, setPackSize] = useState('10 Tablets');
  const [baseUnit, setBaseUnit] = useState('TABLET');
  const [purchaseUnit, setPurchaseUnit] = useState('Box');
  const [conversionFactor, setConversionFactor] = useState<number>(100);
  const [sellingUnit, setSellingUnit] = useState('Tablet');
  const [route, setRoute] = useState('Oral');
  const [purchasePrice, setPurchasePrice] = useState<string>('');
  const [sellingPrice, setSellingPrice] = useState<string>('');

  // Section 3: Regulatory, Storage & Clinical
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [isNarcotic, setIsNarcotic] = useState(false);
  const [storageCondition, setStorageCondition] = useState('Store below 25°C in a dry place');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');

  // Section 4: Media & POS Status
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Quick Create Modal states
  const [quickCreateType, setQuickCreateType] = useState<'category' | 'subcategory' | 'dosageForm' | 'unit' | null>(null);
  const [quickName, setQuickName] = useState('');
  const [quickCode, setQuickCode] = useState('');
  const [quickCategoryGroup, setQuickCategoryGroup] = useState('Solid Forms');
  const [quickUnitType, setQuickUnitType] = useState('COUNT');
  const [quickAllowDecimals, setQuickAllowDecimals] = useState(false);
  const [quickError, setQuickError] = useState('');

  const queryClient = useQueryClient();

  // Self-fetching metadata fallbacks if not supplied by parent
  const { data: fetchedCategories = [] } = useQuery({
    queryKey: ['medicines-meta-categories'],
    queryFn: async () => (await apiClient.get('/medicines/meta/categories')) || [],
    enabled: isOpen && (!categories || categories.length === 0)
  });
  const { data: fetchedGenerics = [] } = useQuery({
    queryKey: ['medicines-meta-generics'],
    queryFn: async () => (await apiClient.get('/medicines/meta/generics')) || [],
    enabled: isOpen && (!generics || generics.length === 0)
  });
  const { data: fetchedManufacturers = [] } = useQuery({
    queryKey: ['medicines-meta-manufacturers'],
    queryFn: async () => (await apiClient.get('/medicines/meta/manufacturers')) || [],
    enabled: isOpen && (!manufacturers || manufacturers.length === 0)
  });
  const { data: fetchedSuppliers = [] } = useQuery({
    queryKey: ['medicines-meta-suppliers'],
    queryFn: async () => (await apiClient.get('/medicines/meta/suppliers')) || [],
    enabled: isOpen && (!suppliers || suppliers.length === 0)
  });

  const effectiveCategories = (categories && categories.length > 0) ? categories : fetchedCategories;
  const effectiveGenerics = (generics && generics.length > 0) ? generics : fetchedGenerics;
  const effectiveManufacturers = (manufacturers && manufacturers.length > 0) ? manufacturers : fetchedManufacturers;
  const effectiveSuppliers = (suppliers && suppliers.length > 0) ? suppliers : fetchedSuppliers;

  // Load Classification Metadata
  const { data: masterMeta } = useQuery({
    queryKey: ['classification-meta'],
    queryFn: () => classificationService.getAllMasterMeta(),
    enabled: isOpen
  });

  const availableCategories = masterMeta?.categories?.length ? masterMeta.categories : effectiveCategories;
  const availableSubcategories = (masterMeta?.subcategories || []).filter(
    (s: any) => !categoryId || s.categoryId === categoryId
  );
  const availableDosageForms = masterMeta?.dosageForms || [];
  const availableSellingUnits = masterMeta?.sellingUnits || [];
  const availablePurchaseUnits = masterMeta?.purchaseUnits || [];

  // Initialize or Reset Form
  useEffect(() => {
    if (editingMedicine) {
      setName(editingMedicine.name || '');
      setBrandName(editingMedicine.brandName || '');
      setSkuCode(editingMedicine.skuCode || '');
      setBarcode(editingMedicine.barcode || '');
      setCategoryId(String(editingMedicine.categoryId || ''));
      setSubCategory(editingMedicine.subCategory || '');
      setSubCategoryId(editingMedicine.subCategoryId ? String(editingMedicine.subCategoryId) : '');
      setManufacturerId(String(editingMedicine.manufacturerId || ''));
      setGenericId(String(editingMedicine.genericId || ''));
      setSupplierId(editingMedicine.supplierId ? String(editingMedicine.supplierId) : '');

      setStrength(editingMedicine.strength || '');
      setDosageForm(editingMedicine.dosageForm || 'TABLET');
      setDosageFormId(editingMedicine.dosageFormId ? String(editingMedicine.dosageFormId) : '');
      setComposition(editingMedicine.composition || '');
      setPackSize(editingMedicine.packSize || '');
      setBaseUnit(editingMedicine.baseUnit || 'TABLET');
      setPurchaseUnit(editingMedicine.purchaseUnit || 'Box');

      if (editingMedicine.packaging && editingMedicine.packaging.length > 0) {
        setPurchaseUnit(editingMedicine.packaging[0].purchaseUnitName || editingMedicine.packaging[0].purchaseUnit || editingMedicine.purchaseUnit || 'Box');
        setConversionFactor(Number(editingMedicine.packaging[0].conversionFactor) || 100);
        setSellingUnit(editingMedicine.packaging[0].sellingUnitName || editingMedicine.packaging[0].sellingUnit || editingMedicine.sellingUnit || 'Tablet');
      } else {
        setConversionFactor(100);
        setSellingUnit(editingMedicine.baseUnit || 'Tablet');
      }

      setRoute(editingMedicine.route || 'Oral');
      setStorageCondition(editingMedicine.storageCondition || 'Store below 25°C in a dry place');
      setPrescriptionRequired(Boolean(editingMedicine.prescriptionRequired));
      setIsNarcotic(Boolean(editingMedicine.isNarcotic));
      setDescription(editingMedicine.description || '');
      setNotes(editingMedicine.notes || '');

      setPurchasePrice(
        editingMedicine.purchasePrice !== undefined && editingMedicine.purchasePrice !== null
          ? String(editingMedicine.purchasePrice)
          : editingMedicine.costPrice
          ? String(editingMedicine.costPrice)
          : ''
      );
      setSellingPrice(
        editingMedicine.sellingPrice !== undefined && editingMedicine.sellingPrice !== null
          ? String(editingMedicine.sellingPrice)
          : ''
      );

      setImageUrl(editingMedicine.imageUrl || '');
      setIsActive(editingMedicine.isActive !== undefined ? editingMedicine.isActive : true);
      setErrorMessage(null);
      setActiveTab('basic');
    } else {
      resetFields();
    }
  }, [editingMedicine, isOpen]);

  const resetFields = () => {
    setName('');
    setBrandName('');
    setSkuCode('');
    setBarcode('');
    setCategoryId('');
    setSubCategory('');
    setSubCategoryId('');
    setManufacturerId('');
    setGenericId('');
    setSupplierId('');

    setStrength('');
    setDosageForm('TABLET');
    setDosageFormId('');
    setComposition('');
    setPackSize('');
    setBaseUnit('TABLET');
    setPurchaseUnit('Box');
    setConversionFactor(100);
    setSellingUnit('Tablet');
    setRoute('Oral');

    setPrescriptionRequired(false);
    setIsNarcotic(false);
    setStorageCondition('Store below 25°C in a dry place');
    setDescription('');
    setNotes('');

    setPurchasePrice('');
    setSellingPrice('');

    setImageUrl('');
    setIsActive(true);
    setErrorMessage(null);
    setActiveTab('basic');
  };

  const handleQuickCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickError('');
    try {
      if (quickCreateType === 'category') {
        const res = await classificationService.createCategory({
          name: quickName.trim(),
          code: quickCode.trim() || undefined
        });
        await queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
        setCategoryId(res.id);
      } else if (quickCreateType === 'subcategory') {
        const res = await classificationService.createSubcategory({
          categoryId,
          name: quickName.trim(),
          code: quickCode.trim() || undefined
        });
        await queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
        setSubCategoryId(res.id);
        setSubCategory(res.name);
      } else if (quickCreateType === 'dosageForm') {
        const res = await classificationService.createDosageForm({
          name: quickName.trim(),
          categoryGroup: quickCategoryGroup
        });
        await queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
        setDosageForm(res.name);
        setDosageFormId(res.id);
      } else if (quickCreateType === 'unit') {
        const res = await classificationService.createSellingUnit({
          name: quickName.trim(),
          abbreviation: quickCode.trim() || quickName.slice(0, 3).toLowerCase(),
          unitType: quickUnitType,
          allowDecimals: quickAllowDecimals
        });
        await queryClient.invalidateQueries({ queryKey: ['classification-meta'] });
        setBaseUnit(res.name.toUpperCase());
        setSellingUnit(res.name);
      }
      setQuickCreateType(null);
      setQuickName('');
      setQuickCode('');
    } catch (err: any) {
      setQuickError(err.message || 'Failed to create item');
    }
  };

  const handleAutoGenerateSku = async () => {
    try {
      const res: any = await apiClient.get('/medicines/generate-sku');
      if (res?.skuCode) {
        setSkuCode(res.skuCode);
      }
    } catch {
      const datePart = formatLocalDate(new Date()).slice(0, 7).replace('-', '');
      const randomSeq = Math.floor(1000 + Math.random() * 9000);
      setSkuCode(`MED-${datePart}-${randomSeq}`);
    }
  };

  const handleSave = async (andAddAnother = false) => {
    setErrorMessage(null);

    // Master Validation
    if (!name.trim()) {
      setErrorMessage('Medicine Generic / Chemical Molecule name is required.');
      setActiveTab('basic');
      return;
    }
    if (!brandName.trim()) {
      setErrorMessage('Medicine Brand / Trade Commercial name is required.');
      setActiveTab('basic');
      return;
    }
    if (!categoryId) {
      setErrorMessage('Please select a therapeutic category.');
      setActiveTab('basic');
      return;
    }
    if (!strength.trim()) {
      setErrorMessage('Please specify strength/concentration (e.g. 500mg, 10ml).');
      setActiveTab('specs');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        name: name.trim(),
        brandName: brandName.trim(),
        skuCode: skuCode.trim() || undefined,
        barcode: barcode.trim() || undefined,
        categoryId,
        subCategory: subCategory.trim() || undefined,
        subCategoryId: subCategoryId || undefined,
        dosageFormId: dosageFormId || undefined,
        purchaseUnit: purchaseUnit || undefined,
        conversionFactor: conversionFactor ? Number(conversionFactor) : undefined,
        sellingUnit: sellingUnit || undefined,
        manufacturerId: manufacturerId || undefined,
        genericId: genericId || undefined,
        supplierId: supplierId || undefined,

        strength: strength.trim(),
        dosageForm,
        composition: composition.trim() || undefined,
        packSize: packSize.trim() || undefined,
        baseUnit,
        route,
        purchasePrice: purchasePrice && !isNaN(parseFloat(purchasePrice)) ? parseFloat(purchasePrice) : undefined,
        sellingPrice: sellingPrice && !isNaN(parseFloat(sellingPrice)) ? parseFloat(sellingPrice) : undefined,
        storageCondition: storageCondition.trim() || undefined,
        prescriptionRequired,
        isNarcotic,
        description: description.trim() || undefined,
        notes: notes.trim() || undefined,

        imageUrl: imageUrl.trim() || undefined,
        isActive
      };

      let savedMed: any = null;
      if (editingMedicine) {
        const res: any = await apiClient.patch(`/medicines/${editingMedicine.id}`, payload);
        savedMed = res?.data || res;
      } else {
        const res: any = await apiClient.post('/medicines', payload);
        savedMed = res?.data || res;
      }

      onSuccess(savedMed);
      if (andAddAnother) {
        resetFields();
        handleAutoGenerateSku();
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save medicine');
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabItems = [
    { id: 'basic', label: '1. Basic Master Info', icon: Pill },
    { id: 'specs', label: '2. Dosage & Packaging', icon: Layers },
    { id: 'clinical', label: '3. Storage & Clinical', icon: ShieldAlert },
    { id: 'media', label: '4. Media & POS Status', icon: ImageIcon }
  ];

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={editingMedicine ? `Edit Medicine Master: ${editingMedicine.brandName}` : 'Add New Medicine Master'}
        maxWidth="4xl"
      >
        <div className="space-y-4">
          {/* Header Info Banner: Separation of Master and Stock */}
          <div className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300">
            <Info className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <span className="font-bold">Permanent Medicine Specifications</span>
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/90">
                Only invariant pharmaceutical product details are configured here. Batch numbers, expiry dates, purchase costs, and stock quantities are managed under <strong>Batches &amp; Stock</strong>.
              </p>
            </div>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto scrollbar-none">
            {tabItems.map((tab) => {
              const Icon = tab.icon;
              const isActiveTab = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    isActiveTab
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* 1. BASIC MASTER INFORMATION */}
          {activeTab === 'basic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Brand / Commercial Name *"
                  placeholder="e.g. Amoxil, Panadol, Augmentin"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                />

                <Input
                  label="Generic Molecule / Chemical Formula *"
                  placeholder="e.g. Amoxicillin Trihydrate, Paracetamol"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Medicine Code (SKU)
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGenerateSku}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Auto-Generate</span>
                    </button>
                  </div>
                  <Input
                    placeholder="e.g. MED-AMX-500"
                    value={skuCode}
                    onChange={(e) => setSkuCode(e.target.value)}
                  />
                </div>

                <Input
                  label="Barcode (EAN-13 / Code 128)"
                  placeholder="e.g. 4792012002022"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Category */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Therapeutic Category *
                    </label>
                    <button
                      type="button"
                      onClick={() => setQuickCreateType('category')}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setSubCategoryId('');
                      setSubCategory('');
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">-- Select Category --</option>
                    {availableCategories.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subcategory */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Sub-Category
                    </label>
                    <button
                      type="button"
                      disabled={!categoryId}
                      onClick={() => setQuickCreateType('subcategory')}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 disabled:opacity-40 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <select
                    value={subCategoryId}
                    disabled={!categoryId}
                    onChange={(e) => {
                      setSubCategoryId(e.target.value);
                      const sub = availableSubcategories.find((s: any) => String(s.id) === e.target.value);
                      setSubCategory(sub ? sub.name : '');
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                  >
                    <option value="">-- Select Sub-Category (Optional) --</option>
                    {availableSubcategories.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Manufacturer */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Manufacturer / Pharmaceutical Lab
                  </label>
                  <select
                    value={manufacturerId}
                    onChange={(e) => setManufacturerId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">-- Select Manufacturer --</option>
                    {effectiveManufacturers.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Supplier */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Primary Distributor / Supplier
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">-- Select Supplier (Optional) --</option>
                    {effectiveSuppliers.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.phone ? `(${s.phone})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 2. SPECIFICATIONS & PACKAGING UNITS */}
          {activeTab === 'specs' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Strength / Concentration *"
                  placeholder="e.g. 500mg, 250mg/5ml, 1% w/w"
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                />

                {/* Dosage Form */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Dosage Form *
                    </label>
                    <button
                      type="button"
                      onClick={() => setQuickCreateType('dosageForm')}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <select
                    value={dosageForm}
                    onChange={(e) => {
                      setDosageForm(e.target.value);
                      const f = availableDosageForms.find((df: any) => df.name === e.target.value);
                      if (f) setDosageFormId(f.id);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                  >
                    {availableDosageForms.length > 0 ? (
                      availableDosageForms.map((df: any) => (
                        <option key={df.id} value={df.name}>
                          {df.name} ({df.categoryGroup})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="TABLET">Tablet</option>
                        <option value="CAPSULE">Capsule</option>
                        <option value="SYRUP">Syrup</option>
                        <option value="INJECTION">Injection</option>
                        <option value="CREAM">Cream</option>
                        <option value="OINTMENT">OINTMENT</option>
                        <option value="DROPS">Drops</option>
                        <option value="INHALER">Inhaler</option>
                        <option value="SUSPENSION">Suspension</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Route */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Administration Route
                  </label>
                  <select
                    value={route}
                    onChange={(e) => setRoute(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Oral">Oral</option>
                    <option value="Topical">Topical</option>
                    <option value="Intravenous (IV)">Intravenous (IV)</option>
                    <option value="Intramuscular (IM)">Intramuscular (IM)</option>
                    <option value="Inhalation">Inhalation</option>
                    <option value="Sublingual">Sublingual</option>
                    <option value="Ophthalmic">Ophthalmic (Eye)</option>
                    <option value="Otic">Otic (Ear)</option>
                    <option value="Nasal">Nasal</option>
                    <option value="Rectal">Rectal</option>
                  </select>
                </div>
              </div>

              <Input
                label="Active Composition / Chemical Formula"
                placeholder="e.g. Each tablet contains Amoxicillin 500mg, Clavulanic Acid 125mg"
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
              />

              {/* Packaging & Unit Conversions */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Boxes className="w-4 h-4 text-emerald-600" />
                  <span>Packaging &amp; Dispensing Unit Conversions</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Input
                    label="Commercial Pack Size"
                    placeholder="e.g. 10 Tablets / Strip"
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                  />

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Base Dispensing Unit *
                    </label>
                    <select
                      value={baseUnit}
                      onChange={(e) => {
                        setBaseUnit(e.target.value);
                        setSellingUnit(e.target.value);
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="TABLET">Tablet</option>
                      <option value="CAPSULE">Capsule</option>
                      <option value="BOTTLE">Bottle</option>
                      <option value="TUBE">Tube</option>
                      <option value="VIAL">Vial</option>
                      <option value="AMPOULE">Ampoule</option>
                      <option value="SACHET">Sachet</option>
                      <option value="PIECE">Piece</option>
                      {availableSellingUnits
                        .filter(
                          (u: any) =>
                            !['TABLET', 'CAPSULE', 'BOTTLE', 'TUBE', 'VIAL', 'AMPOULE', 'SACHET', 'PIECE'].includes(
                              String(u.name || '').toUpperCase()
                            )
                        )
                        .map((u: any) => (
                          <option key={u.id} value={u.name.toUpperCase()}>
                            {u.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Purchase Package Unit
                    </label>
                    <select
                      value={purchaseUnit}
                      onChange={(e) => setPurchaseUnit(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="Box">Box</option>
                      <option value="Carton">Carton</option>
                      <option value="Pack">Pack</option>
                      <option value="Strip">Strip</option>
                      <option value="Bottle">Bottle</option>
                      {availableSellingUnits
                        .filter(
                          (u: any) =>
                            !['BOX', 'CARTON', 'PACK', 'STRIP', 'BOTTLE'].includes(String(u.name || '').toUpperCase())
                        )
                        .map((u: any) => (
                          <option key={u.id} value={u.name}>
                            {u.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <Input
                    label={`Factor (Units in 1 ${purchaseUnit})`}
                    type="number"
                    min="1"
                    value={String(conversionFactor)}
                    onChange={(e) => setConversionFactor(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>

                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-mono">
                  Conversion Rule: 1 {purchaseUnit} = {conversionFactor} {baseUnit}s
                </div>
              </div>

              {/* Standard Reference Pricing */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>Standard Reference Pricing ({ENV.DEFAULT_CURRENCY})</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={`Standard Cost Price / Purchase Cost (${ENV.DEFAULT_CURRENCY})`}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 85.50"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                  />
                  <Input
                    label={`Standard Retail Price / Selling Price (${ENV.DEFAULT_CURRENCY})`}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 110.00"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Sets the default Cost Price for Purchase Orders and GRNs. You can still adjust the exact unit cost on each individual supplier invoice.
                </p>
              </div>
            </div>
          )}

          {/* 3. STORAGE & CLINICAL */}
          {activeTab === 'clinical' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    checked={prescriptionRequired}
                    onChange={(e) => setPrescriptionRequired(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <div>
                    <p className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      Prescription Required (Rx)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Mandatory doctor prescription required before dispensing in POS
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    checked={isNarcotic}
                    onChange={(e) => setIsNarcotic(e.target.checked)}
                    className="w-4 h-4 text-rose-600 rounded"
                  />
                  <div>
                    <p className="font-bold text-xs text-rose-700 dark:text-rose-400">
                      Schedule II Controlled Narcotic
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Requires NMRA controlled substance audit log registration
                    </p>
                  </div>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Storage Instructions &amp; Temperature Conditions</span>
                </label>
                <select
                  value={storageCondition}
                  onChange={(e) => setStorageCondition(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 mb-2"
                >
                  <option value="Store below 25°C in a dry place">Store below 25°C in a dry place (Standard)</option>
                  <option value="Store between 2°C and 8°C (Refrigerate, Do Not Freeze)">Store between 2°C and 8°C (Refrigerated Cold Chain)</option>
                  <option value="Store below 30°C away from direct sunlight">Store below 30°C away from direct sunlight</option>
                  <option value="Protect from light and moisture">Protect from light and moisture</option>
                  <option value="Deep Freeze below -20°C">Deep Freeze below -20°C</option>
                </select>
                <Input
                  value={storageCondition}
                  onChange={(e) => setStorageCondition(e.target.value)}
                  placeholder="Or enter custom storage directions"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Clinical Indications &amp; Therapeutic Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Therapeutic uses, primary indications, dosage guidelines..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Side Effects &amp; Contraindications Information
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Important patient warnings, drug interactions, known side effects..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          )}

          {/* 4. MEDIA & POS STATUS */}
          {activeTab === 'media' && (
            <div className="space-y-4">
              <Input
                label="Medicine Image URL"
                placeholder="https://example.com/medicines/amoxil-500.png"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />

              {imageUrl && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white shrink-0">
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="w-full h-full object-cover"
                      onError={(e: any) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Image Preview</span>
                    <p className="text-[11px] text-slate-500">Image loaded successfully from URL.</p>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <div>
                  <p className="font-bold text-xs text-slate-800 dark:text-slate-200">
                    Active in POS Sales Terminal
                  </p>
                  <p className="text-[11px] text-slate-500">
                    When active, pharmacists and cashiers can search and dispense this medicine
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Modal Footer Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>

            <div className="flex items-center gap-2">
              {!editingMedicine && (
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => handleSave(true)}
                >
                  Save &amp; Add Another
                </Button>
              )}
              <Button
                variant="primary"
                disabled={isSubmitting}
                onClick={() => handleSave(false)}
                className="gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? 'Saving...' : editingMedicine ? 'Save Changes' : 'Create Medicine Master'}</span>
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Quick Create Helper Modal */}
      {quickCreateType && (
        <Modal
          isOpen={!!quickCreateType}
          onClose={() => setQuickCreateType(null)}
          title={`Quick Add: ${
            quickCreateType === 'category'
              ? 'Therapeutic Category'
              : quickCreateType === 'subcategory'
              ? 'Sub-Category'
              : quickCreateType === 'dosageForm'
              ? 'Dosage Form'
              : 'Selling Unit'
          }`}
          maxWidth="sm"
        >
          <form onSubmit={handleQuickCreateSubmit} className="space-y-4">
            {quickError && (
              <div className="p-2 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-lg">
                {quickError}
              </div>
            )}
            <Input
              label="Name *"
              placeholder="e.g. Analgesics, Tablet, Strip"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              autoFocus
            />
            {quickCreateType === 'category' && (
              <Input
                label="Category Code"
                placeholder="e.g. CAT-ANTIBIOTIC"
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value)}
              />
            )}
            {quickCreateType === 'dosageForm' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category Group
                </label>
                <select
                  value={quickCategoryGroup}
                  onChange={(e) => setQuickCategoryGroup(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                >
                  <option value="Solid Forms">Solid Forms</option>
                  <option value="Liquid Forms">Liquid Forms</option>
                  <option value="Semi-Solid Forms">Semi-Solid Forms</option>
                  <option value="Inhalation Forms">Inhalation Forms</option>
                  <option value="Injectables">Injectables</option>
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" type="button" onClick={() => setQuickCreateType(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Create
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
};
