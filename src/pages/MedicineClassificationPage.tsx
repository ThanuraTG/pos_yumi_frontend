import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FolderTree,
  FolderGit2,
  Beaker,
  Boxes,
  Pill,
  ArrowLeft
} from 'lucide-react';
import { CategoriesTab } from '../components/classification/CategoriesTab';
import { SubcategoriesTab } from '../components/classification/SubcategoriesTab';
import { DosageFormsTab } from '../components/classification/DosageFormsTab';
import { UnitManagementTab } from '../components/classification/UnitManagementTab';

export const MedicineClassificationPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'categories';
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              to="/medicines"
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-600 transition-colors font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Medicine Catalog</span>
            </Link>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderTree className="w-6 h-6 text-emerald-600" />
            <span>Medicine Classification & Unit Management</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure therapeutic categories, subcategories, clinical dosage forms, selling/purchase units, and pack size conversion rules
          </p>
        </div>

        <Link
          to="/medicines"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-xs transition-all shrink-0"
        >
          <Pill className="w-4 h-4 text-emerald-600" />
          <span>View Medicine Catalog</span>
        </Link>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-px overflow-x-auto scrollbar-none">
        <button
          onClick={() => handleTabChange('categories')}
          className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'categories'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>Therapeutic Categories</span>
        </button>

        <button
          onClick={() => handleTabChange('subcategories')}
          className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'subcategories'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FolderGit2 className="w-4 h-4" />
          <span>Subcategories</span>
        </button>

        <button
          onClick={() => handleTabChange('dosage-forms')}
          className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'dosage-forms'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Beaker className="w-4 h-4" />
          <span>Clinical Dosage Forms</span>
        </button>

        <button
          onClick={() => handleTabChange('units')}
          className={`flex items-center gap-2 px-4 py-3 font-semibold text-xs border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'units'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Units &amp; Conversion Rules</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'categories' && <CategoriesTab />}
      {activeTab === 'subcategories' && <SubcategoriesTab />}
      {activeTab === 'dosage-forms' && <DosageFormsTab />}
      {activeTab === 'units' && <UnitManagementTab />}
    </div>
  );
};

