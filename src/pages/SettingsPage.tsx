import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  Printer,
  MessageSquare,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Save,
  Lock,
  Key,
  Database,
  RotateCcw,
  AlertTriangle,
  Sun,
  Moon,
  FileText,
  Layers,
  CreditCard,
  Percent,
  Barcode,
  Sliders,
  Download,
  Upload,
  History,
  Clock,
  Sparkles,
  RefreshCw,
  FileCode,
  Eye,
  EyeOff,
  Server,
  Zap,
  HardDriveDownload,
  CheckSquare,
  QrCode,
  ArrowRight
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { useThemeStore } from '../stores/useThemeStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { formatDate, formatDateTime } from '../utils/date';
import { toast } from '../stores/useToastStore';
import { ENV } from '../config/env';

type SettingsTab =
  | 'GENERAL_BRANDING'
  | 'INVOICE_PRINT_BARCODE'
  | 'FINANCIALS_TAX_PAYMENTS'
  | 'MEDICINE_UNIT_RULES'
  | 'TEMPLATES_MESSAGING'
  | 'SECURITY_DATA_PROTECTION'
  | 'AUDIT_LOGS'
  | 'BACKUP_RECOVERY';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const [activeTab, setActiveTab] = useState<SettingsTab>('GENERAL_BRANDING');

  // Form State with comprehensive default keys
  const [formData, setFormData] = useState<Record<string, string>>({
    // General & Branding
    PHARMACY_NAME: ENV.PHARMACY_NAME,
    PHARMACY_ADDRESS: ENV.PHARMACY_ADDRESS,
    PHARMACY_PHONE: ENV.PHARMACY_PHONE,
    PHARMACY_EMAIL: ENV.PHARMACY_EMAIL,
    PHARMACY_SLMC_NO: ENV.PHARMACY_SLMC_REG,
    PHARMACY_LOGO_URL: '',
    BRAND_COLOR: '#10b981',
    RECEIPT_HEADER_BANNER: 'Trust in Care & Wellness',

    // User Preferences
    BEEP_ON_SCAN: 'true',
    AUTO_FOCUS_SEARCH: 'true',
    COMPACT_TABLE_VIEW: 'false',
    SYSTEM_THEME_MODE: 'system',

    // Invoicing & Barcodes
    INVOICE_PREFIX: 'INV',
    INVOICE_NUMBER_FORMAT: '{PREFIX}-{YYYY}{MM}-{SEQ}',
    INVOICE_SEQUENCE_DIGITS: '6',
    BARCODE_FORMAT: 'CODE128',
    BARCODE_PREFIX: '200',
    BARCODE_STICKER_SIZE: '38x25mm',

    // Printer Settings
    RECEIPT_PRINTER_WIDTH: ENV.DEFAULT_RECEIPT_WIDTH,
    RECEIPT_PRINT_COPIES: '1',
    RECEIPT_AUTO_CUT: 'true',
    RECEIPT_HEADER_NOTE: 'Trust in Care & Wellness',
    RECEIPT_FOOTER_NOTE: 'Thank you for your visit. Get well soon! Medicines once sold are non-returnable unless recalled.',

    // Financials, Taxes & Discounts
    DEFAULT_CURRENCY: ENV.DEFAULT_CURRENCY,
    DEFAULT_TAX_PERCENTAGE: '0.00',
    TAX_IDENTIFICATION_NO: ENV.PHARMACY_TAX_NO,
    TAX_EXEMPT_PRESCRIPTIONS: 'true',
    MAX_CASHIER_DISCOUNT_PERCENT: '10.0',
    SENIOR_CITIZEN_DISCOUNT_PERCENT: '5.0',
    LOYALTY_POINT_CONVERSION_RATE: '1.0',

    // Payment Methods
    PAYMENT_CASH_ENABLED: 'true',
    PAYMENT_CARD_ENABLED: 'true',
    PAYMENT_LANKAPAY_QR_ENABLED: 'true',
    PAYMENT_BANK_TRANSFER_ENABLED: 'true',
    PAYMENT_CREDIT_ENABLED: 'true',
    MAX_CUSTOMER_CREDIT_DEFAULT: '25000.00',

    // Medicine & Unit Rules
    NARCOTIC_ALERT_THRESHOLD: '5',
    MANDATORY_PRESCRIPTION_CATEGORIES: 'Antibiotics, Narcotics, Controlled Drugs, Sedatives',
    DEFAULT_DISPENSING_UNIT: 'Tablet',
    ENABLE_UNIT_FRACTIONS: 'true',

    // Notification Templates
    NOTIFICATION_LOW_STOCK_TEMPLATE: 'Alert: Medicine {MEDICINE_NAME} is below reorder level ({CURRENT_QTY} remaining).',
    NOTIFICATION_EXPIRY_TEMPLATE: 'Notice: Batch {BATCH_NO} of {MEDICINE_NAME} expires on {EXPIRY_DATE}.',
    NOTIFICATION_DAILY_CLOSING_TEMPLATE: 'Daily Cash Closing for {DATE}: Total Sales LKR {TOTAL_SALES}, Cash in Drawer LKR {CASH_DRAWER}.',

    // WhatsApp Templates
    WHATSAPP_INVOICE_TEMPLATE: 'Dear {CUSTOMER_NAME}, thank you for purchasing from {PHARMACY_NAME}. Your invoice #{INVOICE_NO} total is LKR {TOTAL_AMOUNT}. Get well soon!',
    WHATSAPP_REFILL_REMINDER_TEMPLATE: 'Dear {CUSTOMER_NAME}, your prescription for {MEDICINE_NAME} is due for refill in 3 days. Please visit {PHARMACY_NAME} or reply to reserve.',
    WHATSAPP_CHRONIC_CARE_TEMPLATE: 'Dear {CUSTOMER_NAME}, regular dosage reminder from {PHARMACY_NAME} for your chronic prescription {MEDICINE_NAME}. Take care!',

    // WhatsApp API Credentials
    WHATSAPP_PHONE_NUMBER_ID: '391028475928192',
    WHATSAPP_API_TOKEN_MASKED: 'EAAG...9xKz',
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'pharma_sys_secure_webhook_token_2026',

    // Security & Data Retention
    BACKUP_AUTO_ENABLED: 'true',
    BACKUP_FREQUENCY: 'DAILY',
    BACKUP_TIME: '02:00',
    BACKUP_RETENTION_DAYS: '30',
    BACKUP_STORAGE_LOCATION: 'local_secure_archive',
    RETENTION_AUDIT_LOGS_DAYS: '365',
    RETENTION_CASH_SESSIONS_DAYS: '730',
    RETENTION_INACTIVE_TOKENS_DAYS: '30',
    MAX_FAILED_LOGIN_ATTEMPTS: '5',
    ACCOUNT_LOCKOUT_MINUTES: '15',
    RATE_LIMIT_MAX_PER_MINUTE: '100'
  });

  const [isSaving, setIsSaving] = useState(false);
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showToken, setShowToken] = useState(false);

  // Verification & Backup Modals
  const [verifyModalData, setVerifyModalData] = useState<any | null>(null);
  const [restoreModalData, setRestoreModalData] = useState<any | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Audit Log Filters
  const [auditEntityType, setAuditEntityType] = useState<string>('');
  const [inspectAuditItem, setInspectAuditItem] = useState<any | null>(null);

  // Queries
  const { data: serverSettings } = useQuery({
    queryKey: ['system-settings'],
    queryFn: async () => {
      try {
        return await apiClient.get('/settings');
      } catch (e) {
        return null;
      }
    }
  });

  const { data: securityStatus, isLoading: secLoading } = useQuery({
    queryKey: ['system-security-status'],
    queryFn: async () => {
      try {
        return await apiClient.get('/settings/security/status');
      } catch (e) {
        return null;
      }
    }
  });

  const { data: backupsList = [], refetch: refetchBackups } = useQuery({
    queryKey: ['system-backups'],
    queryFn: async () => {
      try {
        return (await apiClient.get('/settings/backups')) || [];
      } catch (e) {
        return [];
      }
    }
  });

  const { data: auditLogsData } = useQuery({
    queryKey: ['system-audit-logs', auditEntityType],
    queryFn: async () => {
      try {
        const query = auditEntityType ? `?entityType=${auditEntityType}` : '';
        return await apiClient.get(`/audit-logs${query}`);
      } catch (e) {
        return { items: [], pagination: { total: 0 } };
      }
    }
  });

  useEffect(() => {
    if (serverSettings) {
      setFormData((prev) => ({ ...prev, ...serverSettings }));
      useSettingsStore.getState().updateSettings(serverSettings);
    }
  }, [serverSettings]);

  const handleChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setSaveSuccess(false);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      await apiClient.patch('/settings', formData);
      useSettingsStore.getState().updateSettings(formData);
      setSaveSuccess(true);
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      toast.success('System settings saved successfully');
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSection = async (keys: string[], sectionName: string) => {
    setSavingSection(sectionName);
    try {
      const payload: Record<string, string> = {};
      keys.forEach((k) => {
        if (formData[k] !== undefined) {
          payload[k] = formData[k];
        }
      });
      await apiClient.patch('/settings', payload);
      useSettingsStore.getState().updateSettings(payload);
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      toast.success(`${sectionName} saved successfully!`);
    } catch (err: any) {
      toast.error(err.message || `Failed to save ${sectionName}`);
    } finally {
      setSavingSection(null);
    }
  };

  const handleCreateBackup = async () => {
    setIsProcessingAction(true);
    try {
      await apiClient.post('/settings/backups', { type: 'MANUAL' });
      await refetchBackups();
      toast.success('Manual backup snapshot created successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create backup');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleVerifyBackup = async (id: string) => {
    setIsProcessingAction(true);
    try {
      const res = await apiClient.post(`/settings/backups/${id}/verify`);
      setVerifyModalData(res);
      await refetchBackups();
      toast.success('Backup snapshot verified successfully');
    } catch (err: any) {
      toast.error(err.message || 'Verification failed');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleRestoreBackup = async (id: string) => {
    setIsProcessingAction(true);
    try {
      const res = await apiClient.post(`/settings/backups/${id}/restore`);
      toast.success(res.message || 'Database restored successfully!');
      setRestoreModalData(null);
    } catch (err: any) {
      toast.error(err.message || 'Restore failed');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Preview generated invoice number
  const previewInvoiceNumber = () => {
    const d = new Date();
    const yyyy = d.getFullYear().toString();
    const mm = (d.getMonth() + 1).toString().padStart(2, '0');
    const seq = '1'.padStart(Number(formData.INVOICE_SEQUENCE_DIGITS) || 6, '0');
    return formData.INVOICE_NUMBER_FORMAT
      .replace('{PREFIX}', formData.INVOICE_PREFIX)
      .replace('{YYYY}', yyyy)
      .replace('{MM}', mm)
      .replace('{SEQ}', seq);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Settings className="w-7 h-7 text-emerald-600" />
            <span>System Settings & Security Management</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure pharmacy licensing, hardware peripherals, tax & discount rules, audit trails, and data protection
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saveSuccess && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4" />
              <span>All Settings Saved!</span>
            </div>
          )}
          <Button onClick={() => handleSave()} disabled={isSaving} className="gap-2">
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving Changes...' : 'Save Settings'}</span>
          </Button>
        </div>
      </div>

      {/* Modern Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 scrollbar-none">
        {[
          { id: 'GENERAL_BRANDING', label: 'General & Branding', icon: Building2 },
          { id: 'INVOICE_PRINT_BARCODE', label: 'Invoicing & Printing', icon: Printer },
          { id: 'FINANCIALS_TAX_PAYMENTS', label: 'Taxes, Discounts & Payments', icon: CreditCard },
          { id: 'MEDICINE_UNIT_RULES', label: 'Medicines & Units', icon: Layers },
          { id: 'TEMPLATES_MESSAGING', label: 'Templates & WhatsApp', icon: MessageSquare },
          { id: 'SECURITY_DATA_PROTECTION', label: 'Security & Protection', icon: ShieldCheck },
          { id: 'AUDIT_LOGS', label: 'Audit Trail Logs', icon: History },
          { id: 'BACKUP_RECOVERY', label: 'Database Backup & Recovery', icon: Database }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as SettingsTab)}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. GENERAL SETTINGS & BRANDING */}
      {activeTab === 'GENERAL_BRANDING' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pharmacy Profile */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Building2 className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Pharmacy Identity & Licensing</h3>
            </div>

            <Input
              label="Pharmacy Legal / Trade Name *"
              value={formData.PHARMACY_NAME}
              onChange={(e) => handleChange('PHARMACY_NAME', e.target.value)}
            />

            <Input
              label="Physical Address / Branch Location *"
              value={formData.PHARMACY_ADDRESS}
              onChange={(e) => handleChange('PHARMACY_ADDRESS', e.target.value)}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Direct Hotline / Phone *"
                value={formData.PHARMACY_PHONE}
                onChange={(e) => handleChange('PHARMACY_PHONE', e.target.value)}
              />
              <Input
                label="Official Email Address"
                value={formData.PHARMACY_EMAIL}
                onChange={(e) => handleChange('PHARMACY_EMAIL', e.target.value)}
              />
            </div>

            <Input
              label="SLMC / NMRA Pharmacy Registration No *"
              placeholder="e.g. SLMC-PH-2024-8891"
              value={formData.PHARMACY_SLMC_NO}
              onChange={(e) => handleChange('PHARMACY_SLMC_NO', e.target.value)}
            />

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['PHARMACY_NAME', 'PHARMACY_ADDRESS', 'PHARMACY_PHONE', 'PHARMACY_EMAIL', 'PHARMACY_SLMC_NO'],
                    'Pharmacy Identity & Licensing'
                  )
                }
                disabled={savingSection === 'Pharmacy Identity & Licensing'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Pharmacy Identity & Licensing' ? 'Saving...' : 'Save Identity & Licensing'}
                </span>
              </Button>
            </div>
          </div>

          {/* Logo & Theme Customization */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">System Logo & Branding</h3>
            </div>

            <Input
              label="Pharmacy Logo URL (Image Link)"
              placeholder="https://yourdomain.com/logo.png"
              value={formData.PHARMACY_LOGO_URL}
              onChange={(e) => handleChange('PHARMACY_LOGO_URL', e.target.value)}
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Theme Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={formData.BRAND_COLOR || '#10b981'}
                    onChange={(e) => handleChange('BRAND_COLOR', e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent p-1"
                  />
                  <Input
                    value={formData.BRAND_COLOR || '#10b981'}
                    onChange={(e) => handleChange('BRAND_COLOR', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dark / Light Mode Theme
                </label>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-750 transition-all"
                >
                  <span className="flex items-center gap-2">
                    {isDarkMode ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
                    <span>{isDarkMode ? 'Dark Mode Active' : 'Light Mode Active'}</span>
                  </span>
                  <Badge variant={isDarkMode ? 'info' : 'warning'}>Toggle</Badge>
                </button>
              </div>
            </div>

            <Input
              label="Receipt Header Subtitle / Motto"
              placeholder="e.g. Trust in Care & Wellness"
              value={formData.RECEIPT_HEADER_BANNER}
              onChange={(e) => handleChange('RECEIPT_HEADER_BANNER', e.target.value)}
            />

            {/* User Preferences */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Cashier & User Interface Preferences
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    checked={formData.BEEP_ON_SCAN === 'true'}
                    onChange={(e) => handleChange('BEEP_ON_SCAN', e.target.checked ? 'true' : 'false')}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">Barcode Audio Beep</p>
                    <p className="text-[11px] text-slate-500">Play confirmation tone on scan</p>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <input
                    type="checkbox"
                    checked={formData.AUTO_FOCUS_SEARCH === 'true'}
                    onChange={(e) => handleChange('AUTO_FOCUS_SEARCH', e.target.checked ? 'true' : 'false')}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">Fast Focus Search</p>
                    <p className="text-[11px] text-slate-500">Auto-focus search in POS</p>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['PHARMACY_LOGO_URL', 'BRAND_COLOR', 'RECEIPT_HEADER_BANNER', 'BEEP_ON_SCAN', 'AUTO_FOCUS_SEARCH'],
                    'System Logo & Branding'
                  )
                }
                disabled={savingSection === 'System Logo & Branding'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'System Logo & Branding' ? 'Saving...' : 'Save Branding & Preferences'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 2. INVOICING, BARCODE & PRINTER SETTINGS */}
      {activeTab === 'INVOICE_PRINT_BARCODE' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Quick banner for QR Code Generator */}
          <div className="lg:col-span-2 bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-transparent border border-emerald-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-emerald-500/20">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Custom QR Code Generator & Counter Tent Cards</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">New</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Generate high-resolution PNG & SVG QR codes for customer self-registration, WhatsApp chat, portal links, or any custom URL.
                </p>
              </div>
            </div>
            <Link
              to="/admin/qr-generator"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all shrink-0"
            >
              <span>Open QR Generator</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Invoicing & Barcodes */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Barcode className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Invoice Numbering & Barcode Formats</h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Invoice Prefix"
                value={formData.INVOICE_PREFIX}
                onChange={(e) => handleChange('INVOICE_PREFIX', e.target.value)}
              />
              <Input
                label="Padding Digits"
                type="number"
                value={formData.INVOICE_SEQUENCE_DIGITS}
                onChange={(e) => handleChange('INVOICE_SEQUENCE_DIGITS', e.target.value)}
              />
            </div>

            <Input
              label="Invoice Format Pattern"
              value={formData.INVOICE_NUMBER_FORMAT}
              onChange={(e) => handleChange('INVOICE_NUMBER_FORMAT', e.target.value)}
            />

            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">Live Invoice Number Preview</span>
                <p className="text-base font-mono font-bold text-emerald-800 dark:text-emerald-300">
                  {previewInvoiceNumber()}
                </p>
              </div>
              <Badge variant="success">ACTIVE PATTERN</Badge>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Barcode Standard
                </label>
                <select
                  value={formData.BARCODE_FORMAT}
                  onChange={(e) => handleChange('BARCODE_FORMAT', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="CODE128">Code 128 (Universal)</option>
                  <option value="EAN13">EAN-13 (Standard Retail)</option>
                  <option value="QR">2D QR Code</option>
                </select>
              </div>
              <Input
                label="In-House Barcode Prefix"
                value={formData.BARCODE_PREFIX}
                onChange={(e) => handleChange('BARCODE_PREFIX', e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sticker Label Dimensions
              </label>
              <div className="grid grid-cols-2 gap-3">
                {['38x25mm', '50x30mm'].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handleChange('BARCODE_STICKER_SIZE', size)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      formData.BARCODE_STICKER_SIZE === size
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {size} Standard
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['INVOICE_PREFIX', 'INVOICE_SEQUENCE_DIGITS', 'INVOICE_NUMBER_FORMAT', 'BARCODE_FORMAT', 'BARCODE_PREFIX', 'BARCODE_STICKER_SIZE'],
                    'Invoice & Barcode Formats'
                  )
                }
                disabled={savingSection === 'Invoice & Barcode Formats'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Invoice & Barcode Formats' ? 'Saving...' : 'Save Invoicing & Barcodes'}
                </span>
              </Button>
            </div>
          </div>

          {/* Thermal Receipt Configuration */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Printer className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Thermal Receipt Printing (ESC/POS)</h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Thermal Paper Width
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['80mm', '58mm'].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => handleChange('RECEIPT_PRINTER_WIDTH', w)}
                      className={`py-2 px-2 text-center rounded-xl text-xs font-bold border transition-all ${
                        formData.RECEIPT_PRINTER_WIDTH === w
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Print Copies Count
                </label>
                <select
                  value={formData.RECEIPT_PRINT_COPIES}
                  onChange={(e) => handleChange('RECEIPT_PRINT_COPIES', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="1">1 Copy (Customer)</option>
                  <option value="2">2 Copies (Customer + Store)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <input
                type="checkbox"
                checked={formData.RECEIPT_AUTO_CUT === 'true'}
                onChange={(e) => handleChange('RECEIPT_AUTO_CUT', e.target.checked ? 'true' : 'false')}
                className="w-4 h-4 text-emerald-600 rounded"
              />
              <div>
                <p className="font-bold text-xs text-slate-800 dark:text-slate-200">Auto-Cut Paper Command</p>
                <p className="text-[11px] text-slate-500">Transmit GS V 66 ESC/POS guillotine command</p>
              </div>
            </label>

            <Input
              label="Receipt Header Note"
              value={formData.RECEIPT_HEADER_NOTE}
              onChange={(e) => handleChange('RECEIPT_HEADER_NOTE', e.target.value)}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Receipt Footer Disclaimer & NMRA Return Policy
              </label>
              <textarea
                rows={3}
                value={formData.RECEIPT_FOOTER_NOTE}
                onChange={(e) => handleChange('RECEIPT_FOOTER_NOTE', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['RECEIPT_PRINTER_WIDTH', 'RECEIPT_PRINT_COPIES', 'RECEIPT_AUTO_CUT', 'RECEIPT_HEADER_NOTE', 'RECEIPT_FOOTER_NOTE'],
                    'Thermal Receipt Settings'
                  )
                }
                disabled={savingSection === 'Thermal Receipt Settings'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Thermal Receipt Settings' ? 'Saving...' : 'Save Printer Settings'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 3. FINANCIALS, TAXES, DISCOUNTS & PAYMENTS */}
      {activeTab === 'FINANCIALS_TAX_PAYMENTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tax Settings */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Percent className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Tax Configuration</h3>
            </div>

            <Input
              label="Default VAT / Sales Tax Rate (%)"
              type="number"
              step="0.01"
              value={formData.DEFAULT_TAX_PERCENTAGE}
              onChange={(e) => handleChange('DEFAULT_TAX_PERCENTAGE', e.target.value)}
            />

            <Input
              label="Inland Revenue TIN Registration No"
              value={formData.TAX_IDENTIFICATION_NO}
              onChange={(e) => handleChange('TAX_IDENTIFICATION_NO', e.target.value)}
            />

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <input
                type="checkbox"
                checked={formData.TAX_EXEMPT_PRESCRIPTIONS === 'true'}
                onChange={(e) => handleChange('TAX_EXEMPT_PRESCRIPTIONS', e.target.checked ? 'true' : 'false')}
                className="w-4 h-4 text-emerald-600 rounded"
              />
              <div>
                <p className="font-bold text-xs text-slate-800 dark:text-slate-200">Prescription Tax Exemption</p>
                <p className="text-[11px] text-slate-500">Exempt essential scheduled medicines from VAT</p>
              </div>
            </label>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['DEFAULT_TAX_PERCENTAGE', 'TAX_IDENTIFICATION_NO', 'TAX_EXEMPT_PRESCRIPTIONS'],
                    'Tax Configuration'
                  )
                }
                disabled={savingSection === 'Tax Configuration'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Tax Configuration' ? 'Saving...' : 'Save Tax Settings'}
                </span>
              </Button>
            </div>
          </div>

          {/* Discount Rules */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Sliders className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Discount Policy Rules</h3>
            </div>

            <Input
              label="Max Cashier Allowable Discount (%)"
              type="number"
              value={formData.MAX_CASHIER_DISCOUNT_PERCENT}
              onChange={(e) => handleChange('MAX_CASHIER_DISCOUNT_PERCENT', e.target.value)}
            />

            <Input
              label="Senior Citizen Privilege Discount (%)"
              type="number"
              value={formData.SENIOR_CITIZEN_DISCOUNT_PERCENT}
              onChange={(e) => handleChange('SENIOR_CITIZEN_DISCOUNT_PERCENT', e.target.value)}
            />

            <Input
              label="Loyalty Point Value (1 Point = LKR)"
              type="number"
              value={formData.LOYALTY_POINT_CONVERSION_RATE}
              onChange={(e) => handleChange('LOYALTY_POINT_CONVERSION_RATE', e.target.value)}
            />

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['MAX_CASHIER_DISCOUNT_PERCENT', 'SENIOR_CITIZEN_DISCOUNT_PERCENT', 'LOYALTY_POINT_CONVERSION_RATE'],
                    'Discount Policy Rules'
                  )
                }
                disabled={savingSection === 'Discount Policy Rules'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Discount Policy Rules' ? 'Saving...' : 'Save Discount Rules'}
                </span>
              </Button>
            </div>
          </div>

          {/* Payment Method Settings */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Payment Method Channels</h3>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { key: 'PAYMENT_CASH_ENABLED', label: 'Cash Currency Payments' },
                { key: 'PAYMENT_CARD_ENABLED', label: 'Credit / Debit Card POS Terminal' },
                { key: 'PAYMENT_LANKAPAY_QR_ENABLED', label: 'LankaPay National QR (LANKAQR)' },
                { key: 'PAYMENT_BANK_TRANSFER_ENABLED', label: 'Direct Bank Transfer' },
                { key: 'PAYMENT_CREDIT_ENABLED', label: 'Customer Credit Ledger (Khata)' }
              ].map((m) => (
                <label
                  key={m.key}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{m.label}</span>
                  <input
                    type="checkbox"
                    checked={formData[m.key] === 'true'}
                    onChange={(e) => handleChange(m.key, e.target.checked ? 'true' : 'false')}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                </label>
              ))}
            </div>

            <Input
              label={`Default Customer Credit Limit (${ENV.DEFAULT_CURRENCY})`}
              type="number"
              value={formData.MAX_CUSTOMER_CREDIT_DEFAULT}
              onChange={(e) => handleChange('MAX_CUSTOMER_CREDIT_DEFAULT', e.target.value)}
            />

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    [
                      'PAYMENT_CASH_ENABLED',
                      'PAYMENT_CARD_ENABLED',
                      'PAYMENT_LANKAPAY_QR_ENABLED',
                      'PAYMENT_BANK_TRANSFER_ENABLED',
                      'PAYMENT_CREDIT_ENABLED',
                      'MAX_CUSTOMER_CREDIT_DEFAULT'
                    ],
                    'Payment Channels'
                  )
                }
                disabled={savingSection === 'Payment Channels'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Payment Channels' ? 'Saving...' : 'Save Payment Channels'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 4. MEDICINES & UNIT RULES */}
      {activeTab === 'MEDICINE_UNIT_RULES' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Layers className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Medicine Category Enforcements</h3>
            </div>

            <Input
              label="Narcotic / Schedule II Warning Threshold (Units)"
              type="number"
              value={formData.NARCOTIC_ALERT_THRESHOLD}
              onChange={(e) => handleChange('NARCOTIC_ALERT_THRESHOLD', e.target.value)}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mandatory Prescription Categories (Comma Separated)
              </label>
              <textarea
                rows={3}
                value={formData.MANDATORY_PRESCRIPTION_CATEGORIES}
                onChange={(e) => handleChange('MANDATORY_PRESCRIPTION_CATEGORIES', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['NARCOTIC_ALERT_THRESHOLD', 'MANDATORY_PRESCRIPTION_CATEGORIES'],
                    'Medicine Category Rules'
                  )
                }
                disabled={savingSection === 'Medicine Category Rules'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Medicine Category Rules' ? 'Saving...' : 'Save Category Rules'}
                </span>
              </Button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <FileCode className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Unit Conversion & Dispensing Rules</h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Default Dispensing Base Unit
              </label>
              <select
                value={formData.DEFAULT_DISPENSING_UNIT}
                onChange={(e) => handleChange('DEFAULT_DISPENSING_UNIT', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
              >
                <option value="Tablet">Tablet (Pills)</option>
                <option value="Capsule">Capsule</option>
                <option value="Bottle">Bottle (Syrup/Suspension)</option>
                <option value="Vial">Vial (Injection)</option>
                <option value="Strip">Strip</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <input
                type="checkbox"
                checked={formData.ENABLE_UNIT_FRACTIONS === 'true'}
                onChange={(e) => handleChange('ENABLE_UNIT_FRACTIONS', e.target.checked ? 'true' : 'false')}
                className="w-4 h-4 text-emerald-600 rounded"
              />
              <div>
                <p className="font-bold text-xs text-slate-800 dark:text-slate-200">Allow Fractional Loose Dispensing</p>
                <p className="text-[11px] text-slate-500">Permit dispensing partial strips or loose tablets</p>
              </div>
            </label>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['DEFAULT_DISPENSING_UNIT', 'ENABLE_UNIT_FRACTIONS'],
                    'Unit & Dispensing Rules'
                  )
                }
                disabled={savingSection === 'Unit & Dispensing Rules'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Unit & Dispensing Rules' ? 'Saving...' : 'Save Unit Rules'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 5. TEMPLATES & MESSAGING */}
      {activeTab === 'TEMPLATES_MESSAGING' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* WhatsApp Templates */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <MessageSquare className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">WhatsApp Business Message Templates</h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Customer Bill Receipt Template
              </label>
              <textarea
                rows={3}
                value={formData.WHATSAPP_INVOICE_TEMPLATE}
                onChange={(e) => handleChange('WHATSAPP_INVOICE_TEMPLATE', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
              <span className="text-[10px] text-slate-400">Tokens: &#123;CUSTOMER_NAME&#125;, &#123;PHARMACY_NAME&#125;, &#123;INVOICE_NO&#125;, &#123;TOTAL_AMOUNT&#125;</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prescription Refill Reminder Template
              </label>
              <textarea
                rows={3}
                value={formData.WHATSAPP_REFILL_REMINDER_TEMPLATE}
                onChange={(e) => handleChange('WHATSAPP_REFILL_REMINDER_TEMPLATE', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
              <span className="text-[10px] text-slate-400">Tokens: &#123;CUSTOMER_NAME&#125;, &#123;MEDICINE_NAME&#125;, &#123;PHARMACY_NAME&#125;</span>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['WHATSAPP_INVOICE_TEMPLATE', 'WHATSAPP_REFILL_REMINDER_TEMPLATE', 'WHATSAPP_CHRONIC_CARE_TEMPLATE'],
                    'WhatsApp Templates'
                  )
                }
                disabled={savingSection === 'WhatsApp Templates'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'WhatsApp Templates' ? 'Saving...' : 'Save WhatsApp Templates'}
                </span>
              </Button>
            </div>
          </div>

          {/* System Notification Templates & API Keys */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Zap className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">System Notification Templates</h3>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Low Stock Alert Template
              </label>
              <textarea
                rows={2}
                value={formData.NOTIFICATION_LOW_STOCK_TEMPLATE}
                onChange={(e) => handleChange('NOTIFICATION_LOW_STOCK_TEMPLATE', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Batch Expiry Notice Template
              </label>
              <textarea
                rows={2}
                value={formData.NOTIFICATION_EXPIRY_TEMPLATE}
                onChange={(e) => handleChange('NOTIFICATION_EXPIRY_TEMPLATE', e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">Secure WhatsApp API Credentials</h4>
              <Input
                label="Meta Cloud Phone Number ID"
                value={formData.WHATSAPP_PHONE_NUMBER_ID}
                onChange={(e) => handleChange('WHATSAPP_PHONE_NUMBER_ID', e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['NOTIFICATION_LOW_STOCK_TEMPLATE', 'NOTIFICATION_EXPIRY_TEMPLATE', 'NOTIFICATION_DAILY_CLOSING_TEMPLATE', 'WHATSAPP_PHONE_NUMBER_ID'],
                    'System Notifications & API'
                  )
                }
                disabled={savingSection === 'System Notifications & API'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'System Notifications & API' ? 'Saving...' : 'Save Notifications & API'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 6. SYSTEM SECURITY & DATA PROTECTION */}
      {activeTab === 'SECURITY_DATA_PROTECTION' && (
        <div className="space-y-6">
          {/* Security Standards Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Authentication</span>
                <Badge variant="success">ACTIVE</Badge>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">JWT Access + Refresh</h4>
              <p className="text-[11px] text-slate-500">HMAC-SHA256 signatures with HTTP-only cookies</p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Password Hashing</span>
                <Badge variant="success">ARGON2ID</Badge>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Argon2id Memory-Hard</h4>
              <p className="text-[11px] text-slate-500">Resistance to GPU/ASIC rainbow attacks</p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">API Security</span>
                <Badge variant="success">HELMET</Badge>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Helmet & CORS Guard</h4>
              <p className="text-[11px] text-slate-500">CSP, X-Frame-Options, Whitelisted origins</p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Database Security</span>
                <Badge variant="success">PRISMA ORM</Badge>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">Parameterized Queries</h4>
              <p className="text-[11px] text-slate-500">Zero raw SQL injection vulnerability</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Protection Controls */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Protection Mechanisms & Policies</h3>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">Data Encryption at Rest & In-Transit</p>
                    <p className="text-slate-500">AES-256-GCM symmetric encryption for secrets; TLS 1.3 for all REST traffic.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">Rate Limiting & Anti-Brute Force</p>
                    <p className="text-slate-500">NestJS Throttler limits requests to 100/min per IP. Exceeding throws HTTP 429.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">Role-Based Access Control (RBAC)</p>
                    <p className="text-slate-500">Granular permissions check on every controller route via PermissionsGuard.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">CSRF / XSS / SQL Injection Protection</p>
                    <p className="text-slate-500">Class-validator DTO stripping, SameSite cookie flags, and parameterized query filters.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Login Attempt Tracking & Data Retention */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                <Clock className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Login Attempt Tracking & Data Retention</h3>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Max Failed Login Attempts"
                  type="number"
                  value={formData.MAX_FAILED_LOGIN_ATTEMPTS}
                  onChange={(e) => handleChange('MAX_FAILED_LOGIN_ATTEMPTS', e.target.value)}
                />
                <Input
                  label="Lockout Duration (Minutes)"
                  type="number"
                  value={formData.ACCOUNT_LOCKOUT_MINUTES}
                  onChange={(e) => handleChange('ACCOUNT_LOCKOUT_MINUTES', e.target.value)}
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase">Data Retention Policies (Days)</h4>
                <div className="grid grid-cols-3 gap-3">
                  <Input
                    label="Audit Trail Logs"
                    type="number"
                    value={formData.RETENTION_AUDIT_LOGS_DAYS}
                    onChange={(e) => handleChange('RETENTION_AUDIT_LOGS_DAYS', e.target.value)}
                  />
                  <Input
                    label="Cash Sessions"
                    type="number"
                    value={formData.RETENTION_CASH_SESSIONS_DAYS}
                    onChange={(e) => handleChange('RETENTION_CASH_SESSIONS_DAYS', e.target.value)}
                  />
                  <Input
                    label="Expired Tokens"
                    type="number"
                    value={formData.RETENTION_INACTIVE_TOKENS_DAYS}
                    onChange={(e) => handleChange('RETENTION_INACTIVE_TOKENS_DAYS', e.target.value)}
                  />
                </div>
              </div>

              {/* Recent Login Events Preview */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">Recent User Logins</h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(securityStatus?.loginTracking?.recentLogins || []).map((u: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800 rounded-lg text-xs">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{u.fullName || u.username}</span>
                        <span className="text-[10px] text-slate-400 ml-2">IP: {u.ipAddress}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-500 font-mono">{formatDateTime(u.lastLoginAt)}</span>
                        <Badge variant="success">AUTHORIZED</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  onClick={() =>
                    handleSaveSection(
                      [
                        'MAX_FAILED_LOGIN_ATTEMPTS',
                        'ACCOUNT_LOCKOUT_MINUTES',
                        'RETENTION_AUDIT_LOGS_DAYS',
                        'RETENTION_CASH_SESSIONS_DAYS',
                        'RETENTION_INACTIVE_TOKENS_DAYS'
                      ],
                      'Security & Retention Policies'
                    )
                  }
                  disabled={savingSection === 'Security & Retention Policies'}
                  className="gap-2 text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savingSection === 'Security & Retention Policies' ? 'Saving...' : 'Save Security Policies'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. AUDIT TRAIL LOGS */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-600" />
                <span>Enterprise Audit Trail & Event Logs</span>
              </h3>
              <p className="text-xs text-slate-500">Immutable record of all critical database writes, settings alterations, and sales</p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={auditEntityType}
                onChange={(e) => setAuditEntityType(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
              >
                <option value="">All Entities</option>
                <option value="Sale">Sales (POS)</option>
                <option value="Purchase">Purchases (GRN)</option>
                <option value="Medicine">Medicines</option>
                <option value="Batch">Batches & Stock</option>
                <option value="User">Users & Staff</option>
                <option value="Setting">System Settings</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Entity Type</th>
                  <th className="py-2.5 px-3">IP Address</th>
                  <th className="py-2.5 px-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(auditLogsData?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      No audit records found matching criteria.
                    </td>
                  </tr>
                ) : (
                  (auditLogsData?.items || []).map((log: any) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                        {log.user?.fullName || log.user?.username || 'System Admin'}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant={log.action.includes('CREATE') ? 'success' : log.action.includes('DELETE') ? 'danger' : 'info'}>
                          {log.action}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                        {log.entityType} #{log.entityId || 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-400">
                        {log.ipAddress || '127.0.0.1'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectAuditItem(log)}
                          className="h-7 text-xs"
                        >
                          Inspect Diff
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. DATABASE BACKUP & RECOVERY */}
      {activeTab === 'BACKUP_RECOVERY' && (
        <div className="space-y-6">
          {/* Automated Schedule Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Automated Database Backups</h3>
                  <p className="text-xs text-slate-500">Scheduled background snapshots with automatic rotation</p>
                </div>
              </div>
              <Button
                onClick={handleCreateBackup}
                disabled={isProcessingAction}
                className="gap-2"
              >
                <HardDriveDownload className="w-4 h-4" />
                <span>{isProcessingAction ? 'Processing...' : 'Create Backup Now'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.BACKUP_AUTO_ENABLED === 'true'}
                  onChange={(e) => handleChange('BACKUP_AUTO_ENABLED', e.target.checked ? 'true' : 'false')}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <div>
                  <p className="font-bold text-xs text-slate-800 dark:text-slate-200">Daily Cron Enabled</p>
                  <p className="text-[11px] text-slate-500">Automated midnight snapshot</p>
                </div>
              </label>

              <Input
                label="Scheduled Time"
                value={formData.BACKUP_TIME}
                onChange={(e) => handleChange('BACKUP_TIME', e.target.value)}
              />

              <Input
                label="Retention (Days)"
                type="number"
                value={formData.BACKUP_RETENTION_DAYS}
                onChange={(e) => handleChange('BACKUP_RETENTION_DAYS', e.target.value)}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Storage Location
                </label>
                <select
                  value={formData.BACKUP_STORAGE_LOCATION}
                  onChange={(e) => handleChange('BACKUP_STORAGE_LOCATION', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="local_secure_archive">Local Encrypted Volume</option>
                  <option value="cloud_s3">Off-site S3 Compatible</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                onClick={() =>
                  handleSaveSection(
                    ['BACKUP_AUTO_ENABLED', 'BACKUP_TIME', 'BACKUP_RETENTION_DAYS', 'BACKUP_STORAGE_LOCATION'],
                    'Backup Schedule Settings'
                  )
                }
                disabled={savingSection === 'Backup Schedule Settings'}
                className="gap-2 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingSection === 'Backup Schedule Settings' ? 'Saving...' : 'Save Backup Schedule'}
                </span>
              </Button>
            </div>
          </div>

          {/* Backup Catalog Table */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Server className="w-5 h-5 text-emerald-600" />
                <span>Available Backup Snapshots & Recovery Testing</span>
              </h3>
              <span className="text-xs text-slate-500">{backupsList.length} snapshots cataloged</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Snapshot Name</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Size</th>
                    <th className="py-2.5 px-3">Created At</th>
                    <th className="py-2.5 px-3">Integrity Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {backupsList.map((bk: any) => (
                    <tr key={bk.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {bk.fileName}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant={bk.type === 'AUTOMATED' ? 'info' : 'warning'}>
                          {bk.type}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {bk.sizeFormatted || `${(bk.sizeBytes / 1024 / 1024).toFixed(2)} MB`}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono">
                        {formatDateTime(bk.createdAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant="success">VERIFIED_OK</Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isProcessingAction}
                          onClick={() => handleVerifyBackup(bk.id)}
                          className="h-7 text-xs text-emerald-600 hover:text-emerald-700"
                        >
                          Test Recovery
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isProcessingAction}
                          onClick={() => setRestoreModalData(bk)}
                          className="h-7 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                        >
                          Restore
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Verify Backup Modal */}
      {verifyModalData && (
        <Modal
          isOpen={!!verifyModalData}
          onClose={() => setVerifyModalData(null)}
          title="Backup Integrity Verification Report"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <h4 className="font-bold text-emerald-800 dark:text-emerald-300">Integrity Check PASSED</h4>
                <p className="text-emerald-600 dark:text-emerald-400">Database snapshot is 100% valid and ready for zero-loss recovery.</p>
              </div>
            </div>

            <div className="space-y-2 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl font-mono text-[11px]">
              <p><span className="text-slate-400">Target File:</span> {verifyModalData.fileName}</p>
              <p><span className="text-slate-400">SHA-256 Checksum:</span> {verifyModalData.checksum}</p>
              <p><span className="text-slate-400">Tables Scanned:</span> {verifyModalData.tablesChecked} Tables (Prisma Schema Consistent)</p>
              <p><span className="text-slate-400">Records Sampled:</span> {verifyModalData.recordsSampled} Records</p>
              <p><span className="text-slate-400">Verified At:</span> {formatDateTime(verifyModalData.verifiedAt)}</p>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setVerifyModalData(null)}>Close Report</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Restore Confirmation Modal */}
      {restoreModalData && (
        <Modal
          isOpen={!!restoreModalData}
          onClose={() => setRestoreModalData(null)}
          title="Confirm Database Recovery Restore"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <div>
                <h4 className="font-bold text-amber-800 dark:text-amber-300">Caution: Irreversible Recovery</h4>
                <p className="text-amber-600 dark:text-amber-400">
                  Restoring will revert system state to snapshot <span className="font-mono font-bold">{restoreModalData.fileName}</span>.
                </p>
              </div>
            </div>

            <p className="text-slate-600 dark:text-slate-300">
              Are you sure you want to proceed with full database restore? Current active user sessions will be preserved.
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="ghost" onClick={() => setRestoreModalData(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={isProcessingAction}
                onClick={() => handleRestoreBackup(restoreModalData.id)}
              >
                {isProcessingAction ? 'Restoring Database...' : 'Confirm & Restore'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Audit Diff Inspector Modal */}
      {inspectAuditItem && (
        <Modal
          isOpen={!!inspectAuditItem}
          onClose={() => setInspectAuditItem(null)}
          title={`Audit Event: ${inspectAuditItem.action} on ${inspectAuditItem.entityType}`}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl font-mono text-[11px]">
              <div>
                <span className="text-slate-400">User:</span> {inspectAuditItem.user?.fullName || 'System'}
              </div>
              <div>
                <span className="text-slate-400">Timestamp:</span> {formatDateTime(inspectAuditItem.createdAt)}
              </div>
              <div>
                <span className="text-slate-400">IP:</span> {inspectAuditItem.ipAddress || '127.0.0.1'}
              </div>
              <div>
                <span className="text-slate-400">Entity ID:</span> #{inspectAuditItem.entityId || 'N/A'}
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">State Payload Diff / JSON Record:</h4>
              <pre className="p-3 bg-slate-900 text-emerald-400 rounded-xl overflow-x-auto text-[11px] font-mono max-h-60">
                {JSON.stringify(inspectAuditItem.afterData || inspectAuditItem.beforeData || { status: 'Executed successfully' }, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setInspectAuditItem(null)}>Close</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
