import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  User,
  UserPlus,
  Pill,
  Phone,
  HeartPulse,
  ShieldAlert,
  CheckCircle2,
  MessageSquare,
  Search,
  Send,
  Clock,
  CheckCheck,
  AlertCircle,
  CreditCard,
  QrCode as QrIcon,
  Download,
  Printer,
  Copy,
  ExternalLink,
  Filter,
  Eye,
  Edit,
  FileSpreadsheet,
  Calendar,
  Check,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  MapPin,
  RefreshCw,
  X
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatLKR } from '../utils/currency';
import { formatDateTime, formatDate, formatLocalDate, calculateAge } from '../utils/date';
import { toast } from '../stores/useToastStore';
import { useAuthStore } from '../stores/useAuthStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { ENV } from '../config/env';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { QrCode } from '../components/common/QrCode';
import { BrandLogo } from '../components/common/BrandLogo';
import { SRI_LANKA_DISTRICTS, SRI_LANKA_LOCATIONS } from '../utils/sriLankaLocations';

// Modals
import { RegisterCustomerModal } from '../components/customers/RegisterCustomerModal';
import { AddPatientModal } from '../components/customers/AddPatientModal';
import { SettleCreditModal } from '../components/customers/SettleCreditModal';
import { PatientProfileModal } from '../components/customers/PatientProfileModal';

type CustomerTab =
  | 'CUSTOMERS'
  | 'QR_REGISTRATIONS'
  | 'QR_CODE_MANAGEMENT'
  | 'CREDIT_LEDGER'
  | 'WHATSAPP_LOGS';

export const CustomersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<CustomerTab>('CUSTOMERS');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<
    'ALL' | 'QR_ONLY' | 'MANUAL_ONLY' | 'WITH_CREDIT' | 'ACTIVE_ONLY' | 'INACTIVE_ONLY'
  >('ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');

  // Modals state
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isAddPatientModalOpen, setIsAddPatientModalOpen] = useState(false);
  const [patientModalParentId, setPatientModalParentId] = useState<string | undefined>(undefined);
  const [settleCreditCustomer, setSettleCreditCustomer] = useState<any>(null);
  const [selectedProfileCustomerId, setSelectedProfileCustomerId] = useState<string | null>(null);

  // View Customer Details Modal
  const [viewCustomer, setViewCustomer] = useState<any | null>(null);

  // Edit Customer Modal
  const [editCustomer, setEditCustomer] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editDistrict, setEditDistrict] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editBirthday, setEditBirthday] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [editFamName, setEditFamName] = useState('');
  const [editFamPhone, setEditFamPhone] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // QR Code Management State
  const { settings, updateSettings } = useSettingsStore();
  const { user } = useAuthStore();
  const canManageSettings = Boolean(user?.roles?.includes('SUPER_ADMIN') || user?.permissions?.includes('settings.manage'));
  const qrEnabled = settings.QR_SELF_REGISTRATION_ENABLED !== 'false';
  const [isUpdatingQrSetting, setIsUpdatingQrSetting] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [qrCanvasInstance, setQrCanvasInstance] = useState<HTMLCanvasElement | null>(null);
  const [isPrintPosterOpen, setIsPrintPosterOpen] = useState(false);

  // Direct WhatsApp Reminder modal state
  const [reminderCustomer, setReminderCustomer] = useState<any>(null);
  const [reminderMedicine, setReminderMedicine] = useState('');
  const [reminderDosage, setReminderDosage] = useState('1 Tablet after breakfast daily');
  const [reminderTime, setReminderTime] = useState('08:00 AM');
  const [isSendingReminder, setIsSendingReminder] = useState(false);

  // Dispatch schedule state
  const [isDispatching, setIsDispatching] = useState(false);

  // Dynamic Public Registration URL
  const defaultRegistrationUrl = useMemo(() => {
    return ENV.PUBLIC_CUSTOMER_REGISTER_URL || (typeof window !== 'undefined' ? `${window.location.origin}/customer/register` : 'http://localhost:5173/customer/register');
  }, []);
  const [publicRegistrationUrl, setPublicRegistrationUrl] = useState<string>(defaultRegistrationUrl);
  const [isEditingUrl, setIsEditingUrl] = useState<boolean>(false);

  // 1. Load Customers
  const { data: customers = [], isLoading, refetch: refetchCustomers } = useQuery({
    queryKey: ['customers-list', search, districtFilter],
    queryFn: async () => {
      let url = '/customers';
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (districtFilter !== 'ALL') params.append('district', districtFilter);
      if (params.toString()) url += `?${params.toString()}`;
      return (await apiClient.get(url)) || [];
    }
  });

  // 2. Load Registration Stats Summary
  const { data: statsData } = useQuery({
    queryKey: ['customers-stats-summary'],
    queryFn: async () => (await apiClient.get('/customers/stats/summary')) || {}
  });

  // 3. Load WhatsApp Notification Logs
  const { data: notificationLogs = [], isLoading: logsLoading, refetch: refetchLogs } = useQuery({
    queryKey: ['notification-logs'],
    queryFn: async () => (await apiClient.get('/notifications/logs')) || [],
    enabled: activeTab === 'WHATSAPP_LOGS'
  });

  // Toggle Customer Status Mutation (Active / Inactive)
  const toggleStatusMutation = useMutation({
    mutationFn: async (customerId: string) => {
      return await apiClient.patch(`/customers/${customerId}/status`, {});
    },
    onSuccess: (data: any) => {
      toast.success('Customer status updated successfully');
      queryClient.invalidateQueries({ queryKey: ['customers-list'] });
      queryClient.invalidateQueries({ queryKey: ['customers-stats-summary'] });
      if (viewCustomer && viewCustomer.id === data.id) {
        setViewCustomer(data);
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update customer status');
    }
  });

  // Toggle WhatsApp Consent
  const handleToggleConsent = async (customer: any) => {
    try {
      await apiClient.patch(`/customers/${customer.id}/consent`, {
        consent: !customer.whatsappConsent
      });
      toast.success(
        `WhatsApp consent ${!customer.whatsappConsent ? 'granted' : 'revoked'} for ${customer.name}`
      );
      refetchCustomers();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update WhatsApp consent');
    }
  };

  // Open Edit Customer Modal
  const handleOpenEdit = (customer: any) => {
    setEditCustomer(customer);
    setEditName(customer.name || '');
    setEditPhone(customer.phone || '');
    setEditAddress(customer.address || '');
    setEditDistrict(customer.district || '');
    setEditCity(customer.city || '');
    setEditGender(customer.gender || '');
    setEditBirthday(customer.birthday ? new Date(customer.birthday).toISOString().slice(0, 10) : '');
    setEditStatus(customer.status || 'ACTIVE');
    setEditFamName(customer.familyMemberName || '');
    setEditFamPhone(customer.familyMemberPhone || '');
  };

  // Submit Edit Customer
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCustomer) return;
    setIsSavingEdit(true);
    try {
      await apiClient.patch(`/customers/${editCustomer.id}`, {
        name: editName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim() || undefined,
        district: editDistrict || undefined,
        city: editCity || undefined,
        gender: editGender || undefined,
        birthday: editBirthday || undefined,
        status: editStatus,
        familyMemberName: editFamName.trim() || undefined,
        familyMemberPhone: editFamPhone.trim() || undefined
      });
      toast.success(`Customer "${editName}" updated successfully`);
      setEditCustomer(null);
      refetchCustomers();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update customer');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Direct WhatsApp reminder
  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderCustomer || !reminderMedicine || !reminderDosage) {
      toast.warning('Please fill all reminder details');
      return;
    }
    setIsSendingReminder(true);
    try {
      const res: any = await apiClient.post('/notifications/whatsapp/send', {
        customerId: reminderCustomer.id,
        medicineName: reminderMedicine,
        dosageInstruction: reminderDosage,
        scheduledTime: reminderTime
      });
      if (res?.success === false || res?.status === 'FAILED') {
        toast.error(res?.errorMessage || res?.message || 'WhatsApp gateway failed to deliver reminder');
      } else {
        setReminderCustomer(null);
        setReminderMedicine('');
        setReminderDosage('1 Tablet after breakfast daily');
        toast.success(`WhatsApp refill reminder sent to ${reminderCustomer.phone}`);
      }
      refetchLogs();
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch WhatsApp reminder');
    } finally {
      setIsSendingReminder(false);
    }
  };

  // Copy Registration URL
  const handleCopyUrl = () => {
    navigator.clipboard.writeText(publicRegistrationUrl);
    setCopiedUrl(true);
    toast.success('Registration URL copied to clipboard!');
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  // Download QR Code as PNG
  const handleDownloadQrPng = () => {
    if (!qrCanvasInstance) {
      toast.warning('QR code is still rendering. Please try again.');
      return;
    }
    const pharmacyPrefix = (useSettingsStore.getState().settings.PHARMACY_NAME || ENV.PHARMACY_NAME || ENV.APP_NAME)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-');
    const link = document.createElement('a');
    link.download = `${pharmacyPrefix}-customer-registration-qr.png`;
    link.href = qrCanvasInstance.toDataURL('image/png');
    link.click();
    toast.success('QR Code downloaded as PNG');
  };

  // Export Customers to CSV
  const handleExportCsv = (dataToExport = customers) => {
    if (dataToExport.length === 0) {
      toast.warning('No customer records to export.');
      return;
    }

    const headers = [
      'Customer ID',
      'Full Name',
      'Phone Number',
      'WhatsApp Available',
      'WhatsApp Number',
      'District',
      'City',
      'Address',
      'Family Contact Name',
      'Family Contact Phone',
      'Registration Source',
      'Registration Date',
      'Status',
      `Outstanding Balance (${ENV.DEFAULT_CURRENCY})`
    ];

    const rows = dataToExport.map((c: any) => [
      c.customerCode || `CUS-${String(c.id).padStart(4, '0')}`,
      `"${(c.name || '').replace(/"/g, '""')}"`,
      c.phone || '',
      c.hasWhatsapp ? 'YES' : 'NO',
      c.whatsappNumber || '',
      `"${c.district || ''}"`,
      `"${c.city || ''}"`,
      `"${(c.address || '').replace(/"/g, '""')}"`,
      `"${c.familyMemberName || ''}"`,
      c.familyMemberPhone || '',
      c.registrationSource || 'MANUAL',
      formatDate(c.createdAt),
      c.status || 'ACTIVE',
      Number(c.outstandingBalance || 0).toFixed(2)
    ]);

    const csvContent = [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');

    const pharmacyPrefix = (useSettingsStore.getState().settings.PHARMACY_NAME || ENV.PHARMACY_NAME || ENV.APP_NAME)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${pharmacyPrefix}-customers-${formatLocalDate(new Date())}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Customer roster exported to CSV successfully!');
  };

  // Filter Customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c: any) => {
      const balance = Number(c.outstandingBalance || c.currentBalance || 0);
      const isQr = c.registrationSource === 'QR_CODE';
      const isManual = c.registrationSource === 'MANUAL' || !c.registrationSource;
      const isActive = c.status === 'ACTIVE' || !c.status;
      const isInactive = c.status === 'INACTIVE';

      if (activeTab === 'QR_REGISTRATIONS' && !isQr) return false;

      if (filterType === 'QR_ONLY' && !isQr) return false;
      if (filterType === 'MANUAL_ONLY' && !isManual) return false;
      if (filterType === 'WITH_CREDIT' && balance <= 0) return false;
      if (filterType === 'ACTIVE_ONLY' && !isActive) return false;
      if (filterType === 'INACTIVE_ONLY' && !isInactive) return false;

      return true;
    });
  }, [customers, filterType, activeTab]);

  // Summary Metrics
  const totalCustomers = statsData?.totalCustomers ?? customers.length;
  const todayRegistrations =
    statsData?.todayRegistrations ??
    customers.filter((c: any) => {
      const today = new Date().toDateString();
      return new Date(c.createdAt).toDateString() === today;
    }).length;
  const qrRegistrations =
    statsData?.qrRegistrations ??
    customers.filter((c: any) => c.registrationSource === 'QR_CODE').length;
  const manualRegistrations =
    statsData?.manualRegistrations ??
    customers.filter((c: any) => c.registrationSource === 'MANUAL' || !c.registrationSource).length;
  const activeCustomers =
    statsData?.activeCustomers ??
    customers.filter((c: any) => c.status === 'ACTIVE' || !c.status).length;

  const debtorCustomers = customers.filter(
    (c: any) => Number(c.outstandingBalance || c.currentBalance || 0) > 0
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Customer Management & QR Registration</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                Self-Service Active
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated mobile self-registration, sequential Customer IDs (CUS-XXXX), Sri Lanka 25 districts, and dispensing records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportCsv(filteredCustomers)}
            className="text-xs gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab('QR_CODE_MANAGEMENT')}
            className="text-xs gap-1.5 border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
          >
            <QrIcon className="w-3.5 h-3.5 text-emerald-600" />
            <span>Registration QR Code</span>
          </Button>

          <Button
            size="sm"
            onClick={() => setIsRegisterModalOpen(true)}
            className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Register Customer</span>
          </Button>
        </div>
      </div>

      {/* 5 Summary KPI Cards (Per Requirement 6) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Total Customers</p>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{totalCustomers}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">All registered accounts</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Today's Regs</p>
            <Calendar className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-1">{todayRegistrations}</p>
          <p className="text-[10px] text-emerald-600/80 font-medium mt-0.5">New patients today</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">QR Code Regs</p>
            <QrIcon className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 mt-1">{qrRegistrations}</p>
          <p className="text-[10px] text-blue-600/80 font-medium mt-0.5">Self-scanned via mobile</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Manual Regs</p>
            <UserPlus className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-black text-purple-600 mt-1">{manualRegistrations}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Counter / Admin created</p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Active Status</p>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-1">{activeCustomers}</p>
          <p className="text-[10px] text-emerald-600/80 font-medium mt-0.5">Auto-activated instantly</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('CUSTOMERS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'CUSTOMERS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>All Customers ({totalCustomers})</span>
        </button>

        <button
          onClick={() => setActiveTab('QR_REGISTRATIONS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'QR_REGISTRATIONS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <QrIcon className="w-3.5 h-3.5 text-blue-500" />
          <span>QR Customer Registrations</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-mono">
            {qrRegistrations}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('QR_CODE_MANAGEMENT')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'QR_CODE_MANAGEMENT'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>QR Code Management & Counter Display</span>
        </button>

        <button
          onClick={() => setActiveTab('CREDIT_LEDGER')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'CREDIT_LEDGER'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Credit Ledger</span>
          {debtorCustomers.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white font-mono">
              {debtorCustomers.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('WHATSAPP_LOGS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'WHATSAPP_LOGS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>WhatsApp Reminders</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {notificationLogs.length}
          </span>
        </button>
      </div>

      {/* TAB: QR CODE MANAGEMENT & COUNTER DISPLAY POSTER (Requirement 8) */}
      {activeTab === 'QR_CODE_MANAGEMENT' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: QR Display & Download Actions */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center text-center space-y-4">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600">
                Official Pharmacy Counter QR
              </span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Customer Self-Registration QR Code
              </h3>
              <p className="text-xs text-slate-500 max-w-sm">
                Customers can scan this QR code with any smartphone camera to open the public registration form.
              </p>
            </div>

            {/* QR Code Container */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-inner flex flex-col items-center">
              <QrCode
                value={publicRegistrationUrl}
                size={220}
                onCanvasReady={(c) => setQrCanvasInstance(c)}
              />

              {isEditingUrl ? (
                <div className="mt-3 w-full max-w-[240px] space-y-1.5">
                  <input
                    type="text"
                    value={publicRegistrationUrl}
                    onChange={(e) => setPublicRegistrationUrl(e.target.value)}
                    placeholder="http://localhost:5173/customer/register"
                    className="w-full px-2 py-1 text-[11px] font-mono border rounded-lg dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100"
                  />
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPublicRegistrationUrl(defaultRegistrationUrl);
                        setIsEditingUrl(false);
                      }}
                      className="text-[10px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingUrl(false)}
                      className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 px-1.5 py-0.5"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-1.5 mt-2 max-w-[240px]">
                  <a
                    href={publicRegistrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-mono text-slate-600 dark:text-slate-300 font-semibold hover:text-emerald-600 dark:hover:text-emerald-400 truncate flex items-center gap-1 transition-colors"
                    title="Click to open registration form in browser"
                  >
                    <span className="truncate">{publicRegistrationUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsEditingUrl(true)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                    title="Customize Registration URL"
                  >
                    <Edit className="w-3 h-3 shrink-0" />
                  </button>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="w-full space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  onClick={handleDownloadQrPng}
                  className="w-full text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsPrintPosterOpen(true)}
                  className="w-full text-xs gap-1.5 border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Counter Card</span>
                </Button>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyUrl}
                className="w-full text-xs gap-1.5"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Copied to Clipboard!' : 'Copy Registration URL'}</span>
              </Button>
            </div>
          </div>

          {/* Right: Registration Stats & Counter Settings */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">QR Code Status & Configuration</h3>
                  <p className="text-xs text-slate-400">Manage self-registration availability and live tracking</p>
                </div>
                <button
                  disabled={!canManageSettings || isUpdatingQrSetting}
                  onClick={async () => {
                    if (!canManageSettings) {
                      toast.error('Only administrators with settings.manage can toggle public QR registration.');
                      return;
                    }
                    const nextVal = !qrEnabled;
                    setIsUpdatingQrSetting(true);
                    try {
                      await apiClient.patch('/settings', {
                        settings: { QR_SELF_REGISTRATION_ENABLED: String(nextVal) }
                      });
                      updateSettings({ QR_SELF_REGISTRATION_ENABLED: String(nextVal) });
                      toast.success(`QR Customer Self-Registration ${nextVal ? 'Enabled' : 'Disabled'}`);
                    } catch (err: any) {
                      toast.error(err?.message || 'Failed to update QR setting');
                    } finally {
                      setIsUpdatingQrSetting(false);
                    }
                  }}
                  className="flex items-center gap-1.5 text-xs font-bold disabled:opacity-60"
                  title={canManageSettings ? 'Toggle public QR self-registration' : 'Requires settings.manage permission'}
                >
                  {qrEnabled ? (
                    <span className="text-emerald-600 flex items-center gap-1">
                      <ToggleRight className="w-6 h-6 text-emerald-600" /> ACTIVE & ONLINE
                    </span>
                  ) : (
                    <span className="text-slate-400 flex items-center gap-1">
                      <ToggleLeft className="w-6 h-6 text-slate-400" /> DISABLED
                    </span>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/60">
                  <p className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold uppercase">QR Total Regs</p>
                  <p className="text-xl font-bold text-emerald-600 mt-1">{qrRegistrations}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Completed via mobile</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/60">
                  <p className="text-[10px] text-blue-800 dark:text-blue-300 font-bold uppercase">Instant Approval</p>
                  <p className="text-xl font-bold text-blue-600 mt-1">100%</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Zero admin delay</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/60">
                  <p className="text-[10px] text-purple-800 dark:text-purple-300 font-bold uppercase">Coverage</p>
                  <p className="text-xl font-bold text-purple-600 mt-1">25 Districts</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Sri Lanka Nationwide</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
                <p className="font-bold text-slate-800 dark:text-slate-200">Public Access Route:</p>
                <div className="flex items-center gap-2">
                  <input
                    disabled
                    value={publicRegistrationUrl}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-xs text-slate-600 dark:text-slate-300"
                  />
                  <a
                    href={publicRegistrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-emerald-600 shrink-0"
                    title="Open Registration Page in New Tab"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
                <p className="text-[11px] text-slate-400">
                  Does not require customer login or staff credentials. Protected with rate limiting and honeypot validation.
                </p>
              </div>

              {/* Counter instructions */}
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <p className="font-bold text-slate-800 dark:text-slate-200">Counter Instructions for Cashiers:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Place the printed QR code counter card near POS Terminal 1 & 2.</li>
                  <li>Instruct patients collecting chronic prescriptions to scan the QR code to register for free automated refill reminders.</li>
                  <li>Once submitted, the patient appears immediately in POS counter search by typing their name, phone, or Customer ID (e.g. CUS-0001).</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: ALL CUSTOMERS & TAB 2: QR CUSTOMER REGISTRATIONS */}
      {(activeTab === 'CUSTOMERS' || activeTab === 'QR_REGISTRATIONS') && (
        <div className="space-y-4">
          {/* Search & Multi-Filter Bar */}
          <div className="flex flex-col lg:flex-row gap-3 justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search CUS-XXXX, Name, Phone, City..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              {/* District Filter */}
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                <option value="ALL">All Districts (25)</option>
                {SRI_LANKA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              {/* Status / Source Filter */}
              {activeTab === 'CUSTOMERS' && (
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  <option value="ALL">All Sources & Statuses</option>
                  <option value="QR_ONLY">QR Code Registrations Only</option>
                  <option value="MANUAL_ONLY">Manual Registrations Only</option>
                  <option value="ACTIVE_ONLY">Active Customers Only</option>
                  <option value="INACTIVE_ONLY">Inactive Customers Only</option>
                  <option value="WITH_CREDIT">Has Outstanding Credit</option>
                </select>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => refetchCustomers()}
                className="text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
              </Button>
            </div>
          </div>

          {/* Customer Registration Table (Requirement 6) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3.5">Customer ID</th>
                    <th className="px-4 py-3.5">Customer Name</th>
                    <th className="px-4 py-3.5">Phone Number</th>
                    <th className="px-4 py-3.5">WhatsApp</th>
                    <th className="px-4 py-3.5">District & City</th>
                    <th className="px-4 py-3.5">Registration Source</th>
                    <th className="px-4 py-3.5">Reg. Date</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                        Loading customer records...
                      </td>
                    </tr>
                  ) : filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                        No customer records matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c: any) => {
                      const displayCode = c.customerCode || `CUS-${String(c.id).padStart(4, '0')}`;
                      const isQr = c.registrationSource === 'QR_CODE';
                      const isActive = c.status === 'ACTIVE' || !c.status;

                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          {/* Customer ID (CUS-0001) */}
                          <td className="px-4 py-3.5">
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                              {displayCode}
                            </span>
                          </td>

                          {/* Customer Name */}
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                            {c.email && (
                              <p className="text-[11px] text-slate-400 truncate max-w-[140px]">{c.email}</p>
                            )}
                          </td>

                          {/* Primary Phone */}
                          <td className="px-4 py-3.5 font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {c.phone}
                          </td>

                          {/* WhatsApp Available */}
                          <td className="px-4 py-3.5">
                            {c.hasWhatsapp !== false ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                                <MessageSquare className="w-3 h-3" /> Available
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Not Available</span>
                            )}
                          </td>

                          {/* District & City */}
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {c.city || c.district || '-'}
                            </p>
                            {c.city && c.district && (
                              <p className="text-[10px] text-slate-400">{c.district}</p>
                            )}
                          </td>

                          {/* Registration Source (QR Code / Manual) */}
                          <td className="px-4 py-3.5">
                            {isQr ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                <QrIcon className="w-3 h-3" /> QR Code
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                <User className="w-3 h-3" /> Manual
                              </span>
                            )}
                          </td>

                          {/* Registration Date */}
                          <td className="px-4 py-3.5 font-mono text-[11px] text-slate-500">
                            {formatDate(c.createdAt)}
                          </td>

                          {/* Status (Active / Inactive) */}
                          <td className="px-4 py-3.5">
                            <button
                              onClick={() => toggleStatusMutation.mutate(String(c.id))}
                              title="Click to toggle status"
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase transition-all ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                              }`}
                            >
                              {isActive ? 'ACTIVE' : 'INACTIVE'}
                            </button>
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setViewCustomer(c)}
                                className="text-xs p-1.5"
                                title="View Customer Details"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-600" />
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenEdit(c)}
                                className="text-xs p-1.5"
                                title="Edit Customer Details"
                              >
                                <Edit className="w-3.5 h-3.5 text-blue-600" />
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setReminderCustomer(c);
                                  setReminderMedicine(
                                    c.patients?.[0]?.prescriptions?.[0]?.medicineName || 'Prescription Refill'
                                  );
                                }}
                                className="text-xs p-1.5 text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                                title="Send WhatsApp Message"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CREDIT LEDGER (Existing Feature Preserved) */}
      {activeTab === 'CREDIT_LEDGER' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Customer Khata Credit Outstanding</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="p-3">Customer ID & Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3 text-right">Outstanding Balance</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {debtorCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400">
                        No customers with outstanding credit balances.
                      </td>
                    </tr>
                  ) : (
                    debtorCustomers.map((d: any) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="p-3">
                          <span className="font-mono text-xs text-slate-400 mr-2">
                            {d.customerCode || `CUS-${d.id}`}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">{d.name}</span>
                        </td>
                        <td className="p-3 font-mono">{d.phone}</td>
                        <td className="p-3 text-right font-mono font-bold text-rose-600">
                          {formatLKR(Number(d.outstandingBalance || 0))}
                        </td>
                        <td className="p-3 text-right">
                          <Button
                            size="sm"
                            onClick={() => setSettleCreditCustomer(d)}
                            className="text-xs bg-emerald-600 text-white"
                          >
                            Settle Credit
                          </Button>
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

      {/* TAB: WHATSAPP LOGS (Existing Feature Preserved) */}
      {activeTab === 'WHATSAPP_LOGS' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">Notification & Reminders History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Template</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {notificationLogs.map((log: any) => (
                  <tr key={log.id}>
                    <td className="p-3 font-mono">{formatDateTime(log.createdAt)}</td>
                    <td className="p-3 font-mono font-bold">{log.recipientPhone}</td>
                    <td className="p-3 font-mono">{log.templateName}</td>
                    <td className="p-3">
                      <Badge variant={log.status === 'DELIVERED' || log.status === 'READ' ? 'success' : 'info'}>
                        {log.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ----------------- MODAL: VIEW CUSTOMER DETAILS ----------------- */}
      {viewCustomer && (
        <Modal
          isOpen={Boolean(viewCustomer)}
          onClose={() => setViewCustomer(null)}
          title="Customer & Patient Full Record"
        >
          <div className="space-y-4 text-xs">
            {/* Header ID Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex justify-between items-center">
              <div>
                <span className="text-[10px] text-emerald-200 uppercase font-bold tracking-wider">Customer ID</span>
                <h3 className="text-2xl font-mono font-bold">
                  {viewCustomer.customerCode || `CUS-${String(viewCustomer.id).padStart(4, '0')}`}
                </h3>
                <p className="text-xs font-semibold mt-0.5">{viewCustomer.name}</p>
              </div>
              <div className="text-right space-y-1">
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold uppercase">
                  {viewCustomer.status || 'ACTIVE'}
                </span>
                <p className="text-[10px] text-emerald-200">
                  Source: {viewCustomer.registrationSource === 'QR_CODE' ? 'QR Code Scanned' : 'Manual Entry'}
                </p>
              </div>
            </div>

            {/* Core Info Grid */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-slate-400 text-[10px]">Primary Mobile Phone</span>
                <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{viewCustomer.phone}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px]">WhatsApp Number</span>
                <p className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {viewCustomer.hasWhatsapp !== false ? viewCustomer.whatsappNumber || viewCustomer.phone : 'None'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px]">District & City</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewCustomer.city || '-'}, {viewCustomer.district || '-'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px]">Gender</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewCustomer.gender || 'Not specified'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px]">Birthday (Date of Birth)</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewCustomer.birthday ? formatDate(viewCustomer.birthday) : '-'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 text-[10px]">Age</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {(() => {
                    const computedAge = calculateAge(viewCustomer.birthday);
                    if (computedAge !== null) {
                      return (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                            {computedAge} Years
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            {computedAge >= 18 ? 'Adult' : 'Child'}
                          </span>
                        </span>
                      );
                    }
                    if (viewCustomer.patients?.[0]?.age) {
                      return (
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {viewCustomer.patients[0].age} Years
                        </span>
                      );
                    }
                    return '-';
                  })()}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 text-[10px]">Residential Address</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">{viewCustomer.address || '-'}</p>
              </div>
            </div>

            {/* Family Member Emergency Contact */}
            {(viewCustomer.familyMemberName || viewCustomer.familyMemberPhone) && (
              <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/60 space-y-1">
                <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> Emergency Family Contact
                </span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewCustomer.familyMemberName || 'Family Member'}:{' '}
                  <span className="font-mono">{viewCustomer.familyMemberPhone || '-'}</span>
                </p>
              </div>
            )}

            {/* Consents & Compliance */}
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant={viewCustomer.privacyConsent ? 'success' : 'danger'}>
                PDPA Consent: {viewCustomer.privacyConsent ? 'Signed' : 'Pending'}
              </Badge>
              <Badge variant={viewCustomer.whatsappConsent ? 'success' : 'neutral'}>
                WhatsApp Alerts: {viewCustomer.whatsappConsent ? 'Consented' : 'Opted Out'}
              </Badge>
              <Badge variant={viewCustomer.medicineReminderConsent ? 'success' : 'neutral'}>
                Refill Reminders: {viewCustomer.medicineReminderConsent ? 'Subscribed' : 'Off'}
              </Badge>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setViewCustomer(null)}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const cust = viewCustomer;
                  setViewCustomer(null);
                  handleOpenEdit(cust);
                }}
                className="bg-emerald-600 text-white"
              >
                Edit Customer
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ----------------- MODAL: EDIT CUSTOMER DETAILS ----------------- */}
      {editCustomer && (
        <Modal
          isOpen={Boolean(editCustomer)}
          onClose={() => setEditCustomer(null)}
          title={`Edit Customer: ${editCustomer.customerCode || editCustomer.name}`}
        >
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <Input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Phone</label>
                <Input
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Gender</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                >
                  <option value="">-- Select Gender --</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold">Birthday</label>
                  {editBirthday && (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      Age: {calculateAge(editBirthday)} Yrs
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={editBirthday}
                  onChange={(e) => setEditBirthday(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Address</label>
              <textarea
                rows={2}
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">District</label>
                <select
                  value={editDistrict}
                  onChange={(e) => {
                    setEditDistrict(e.target.value);
                    setEditCity('');
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">-- Select District --</option>
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">City</label>
                <select
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  disabled={!editDistrict}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs disabled:opacity-50"
                >
                  <option value="">-- Select City --</option>
                  {(SRI_LANKA_LOCATIONS[editDistrict] || []).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-[10px] font-bold uppercase text-slate-500">Emergency Family Contact</span>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Family Name"
                  value={editFamName}
                  onChange={(e) => setEditFamName(e.target.value)}
                />
                <Input
                  placeholder="Family Phone"
                  value={editFamPhone}
                  onChange={(e) => setEditFamPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditCustomer(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingEdit}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isSavingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ----------------- MODAL: PRINT COUNTER CARD (Requirement 8) ----------------- */}
      {isPrintPosterOpen && (
        <Modal
          isOpen={isPrintPosterOpen}
          onClose={() => setIsPrintPosterOpen(false)}
          title="Printable Pharmacy Counter QR Display"
        >
          <div className="space-y-4 text-center">
            {/* Printable Counter Display Canvas */}
            <div className="p-6 bg-white text-slate-900 border-2 border-slate-900 rounded-3xl shadow-md space-y-4 max-w-sm mx-auto print:border-none print:shadow-none">
              <div className="space-y-1">
                <div className="inline-flex w-12 h-12 p-1.5 rounded-xl bg-white border border-slate-200 shadow-xs mb-1 items-center justify-center">
                  <BrandLogo className="w-full h-full" alt={ENV.APP_NAME} />
                </div>
                <h2 className="text-xl font-black uppercase tracking-tight">
                  {useSettingsStore.getState().settings.PHARMACY_NAME || ENV.PHARMACY_NAME || `${ENV.APP_NAME} Healthcare`}
                </h2>
                <p className="text-xs font-semibold text-emerald-700">Official Pharmacy Customer Registration</p>
              </div>

              <div className="py-2 flex justify-center">
                <QrCode value={publicRegistrationUrl} size={180} />
              </div>

              <div className="p-3 bg-slate-100 rounded-xl space-y-1.5 text-xs text-left">
                <p className="font-bold text-center text-slate-800">Scan to Register in 30 Seconds:</p>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-600">
                  <li>Open camera on your smartphone.</li>
                  <li>Scan the QR code to open the registration form.</li>
                  <li>Receive your Customer ID & get WhatsApp receipts!</li>
                </ol>
              </div>

              <p className="text-[10px] text-slate-400">
                Instant Automatic Activation • No Cashier Waiting Required
              </p>
            </div>

            <div className="flex justify-center gap-3 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsPrintPosterOpen(false)}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => window.print()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Print Counter Poster
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Existing modals */}
      <RegisterCustomerModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        onSuccess={() => refetchCustomers()}
      />

      <AddPatientModal
        isOpen={isAddPatientModalOpen}
        onClose={() => setIsAddPatientModalOpen(false)}
        customers={customers}
        preselectedCustomerId={patientModalParentId || undefined}
        onSuccess={() => refetchCustomers()}
      />

      <SettleCreditModal
        isOpen={Boolean(settleCreditCustomer)}
        onClose={() => setSettleCreditCustomer(null)}
        customer={settleCreditCustomer}
        onSuccess={() => refetchCustomers()}
      />

      {selectedProfileCustomerId && (
        <PatientProfileModal
          isOpen={Boolean(selectedProfileCustomerId)}
          onClose={() => setSelectedProfileCustomerId(null)}
          customerId={selectedProfileCustomerId}
          onOpenSettleCredit={(c) => setSettleCreditCustomer(c)}
          onOpenAddPatient={(cId) => {
            setPatientModalParentId(cId);
            setIsAddPatientModalOpen(true);
          }}
          onSuccess={() => refetchCustomers()}
        />
      )}

      {/* Direct WhatsApp Medication Reminder Modal */}
      {reminderCustomer && (
        <Modal
          isOpen={Boolean(reminderCustomer)}
          onClose={() => setReminderCustomer(null)}
          title={`Send WhatsApp Refill Reminder • ${reminderCustomer.name}`}
          maxWidth="md"
        >
          <form onSubmit={handleSendReminder} className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">{reminderCustomer.name}</p>
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                  {reminderCustomer.whatsappNumber || reminderCustomer.phone}
                </p>
              </div>
              <Badge variant={reminderCustomer.whatsappConsent ? 'success' : 'warning'}>
                {reminderCustomer.whatsappConsent ? 'WhatsApp Consented' : 'Consent Pending'}
              </Badge>
            </div>

            <Input
              label="Medicine / Refill Item *"
              required
              value={reminderMedicine}
              onChange={(e) => setReminderMedicine(e.target.value)}
              placeholder="e.g. Metformin 500mg"
            />

            <Input
              label="Dosage Instructions *"
              required
              value={reminderDosage}
              onChange={(e) => setReminderDosage(e.target.value)}
              placeholder="e.g. 1 Tablet after meals twice daily"
            />

            <Input
              label="Scheduled Time / Note"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              placeholder="e.g. 08:00 AM"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="secondary" onClick={() => setReminderCustomer(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={isSendingReminder} className="gap-1.5">
                <Send className="w-3.5 h-3.5" />
                <span>Send WhatsApp Reminder</span>
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
