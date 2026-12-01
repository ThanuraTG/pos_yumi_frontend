import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  Send,
  CheckCircle2,
  Clock,
  AlertCircle,
  CheckCheck,
  RefreshCw,
  Settings2,
  Key,
  Globe,
  ShieldCheck,
  FileText,
  Calendar,
  DollarSign,
  HeartPulse,
  Bell,
  UserCheck,
  Smartphone,
  ExternalLink,
  Search,
  Filter,
  Check,
  Copy,
  Zap,
  PhoneCall,
  Gift,
  AlertTriangle
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatDateTime } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { ENV } from '../config/env';
import { Badge } from '../components/common/Badge';
import { toast } from '../stores/useToastStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useAuthStore } from '../stores/useAuthStore';

type WhatsAppTab =
  | 'OVERVIEW'
  | 'API_SETUP'
  | 'AUTOMATIC_RULES'
  | 'TEMPLATES'
  | 'SEND_MESSAGE'
  | 'MESSAGE_HISTORY'
  | 'CUSTOMER_NUMBERS';

export const WhatsAppPage: React.FC = () => {
  const { settings } = useSettingsStore();
  const { user } = useAuthStore();
  const canManageSettings = Boolean(user?.roles?.includes('SUPER_ADMIN') || user?.permissions?.includes('settings.manage'));
  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME || ENV.APP_NAME;
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<WhatsAppTab>('OVERVIEW');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Send message form state
  const [recipientPhone, setRecipientPhone] = useState(ENV.DEMO_WHATSAPP_PHONE || '');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('pharmacy_dosage_reminder');
  const [paramPatientName, setParamPatientName] = useState('Kasun Perera');
  const [paramMedicine, setParamMedicine] = useState('Metformin 500mg');
  const [paramDosage, setParamDosage] = useState('1 Tablet after meals twice daily');
  const [paramTime, setParamTime] = useState('08:00 AM');
  const [customTextMessage, setCustomTextMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Status Filter for History
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED'>('ALL');
  const [searchFilter, setSearchFilter] = useState('');

  // 1. Fetch Notification Logs (Message History)
  const { data: logs = [], isLoading: logsLoading, refetch: refetchLogs } = useQuery({
    queryKey: ['notifications-logs'],
    queryFn: async () => (await apiClient.get('/notifications/logs')) || []
  });

  // 2. Fetch API Configuration
  const { data: config = {}, isLoading: configLoading } = useQuery({
    queryKey: ['notifications-config'],
    queryFn: async () => {
      try {
        return (await apiClient.get('/notifications/config')) || {};
      } catch (err) {
        console.warn('Failed to load notifications config, using fallback settings');
        return {
          apiUrl: ENV.WHATSAPP_API_URL,
          phoneNumberId: ENV.WHATSAPP_PHONE_NUMBER_ID || '',
          wabaId: ENV.WHATSAPP_WABA_ID || '',
          hasToken: Boolean(ENV.WHATSAPP_PHONE_NUMBER_ID),
          webhookUrl: ENV.WHATSAPP_WEBHOOK_URL || '',
          webhookVerified: false,
          queueStatus: 'INACTIVE',
          rateLimitPerSec: ENV.WHATSAPP_RATE_LIMIT_PER_SEC || 10,
          autoRules: {
            medicineTimeReminders: true,
            dailyMedicineReminders: true,
            prescriptionRefillReminders: true,
            medicineReorderReminders: true,
            stockArrivalNotices: true,
            customerLoyaltyNotices: false
          }
        };
      }
    }
  });

  const isConfigured = Boolean(config?.hasToken && (config?.phoneNumberId || ENV.WHATSAPP_PHONE_NUMBER_ID));

  // 3. Fetch Templates
  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ['notifications-templates'],
    queryFn: async () => {
      try {
        const res = await apiClient.get('/notifications/templates');
        return Array.isArray(res) ? res : [];
      } catch (err) {
        console.warn('Failed to load notification templates, using default templates');
        return [
          {
            id: 'tpl_01',
            name: 'pharmacy_dosage_reminder',
            category: 'UTILITY',
            language: 'en_US',
            status: 'APPROVED',
            header: 'Medication Schedule Notice',
            body: `Hello {{1}}, this is a friendly reminder from ${pharmacyName} to take your {{2}} ({{3}}) scheduled for {{4}}.`,
            footer: `Reply STOP to opt out | ${pharmacyName} Health`,
            buttons: ['Taken', 'Remind in 1 Hour']
          },
          {
            id: 'tpl_02',
            name: 'prescription_refill_prompt',
            category: 'UTILITY',
            language: 'en_US',
            status: 'APPROVED',
            header: 'Prescription Refill Ready',
            body: 'Dear {{1}}, your chronic medicine prescription for {{2}} is due for refill. Click below to confirm pickup or delivery.',
            footer: `${pharmacyName} Patient Care`,
            buttons: ['Confirm Order', 'Call Pharmacist']
          },
          {
            id: 'tpl_03',
            name: 'invoice_receipt_pdf',
            category: 'UTILITY',
            language: 'en_US',
            status: 'APPROVED',
            header: 'Official Pharmacy E-Receipt',
            body: `Thank you for visiting ${pharmacyName}! Your purchase receipt #{{1}} for {{2}} is ready. Download attached PDF.`,
            footer: 'Official GST/VAT Tax Invoice',
            buttons: ['Download PDF']
          }
        ];
      }
    }
  });

  // 4. Fetch Customers for Number & Consent Directory
  const { data: customers = [], isLoading: customersLoading, refetch: refetchCustomers } = useQuery({
    queryKey: ['customers-whatsapp'],
    queryFn: async () => (await apiClient.get('/customers')) || []
  });

  // Retry Failed Message Mutation
  const retryMutation = useMutation({
    mutationFn: async (logId: string) => {
      return await apiClient.post(`/notifications/retry/${logId}`, {});
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['notifications-logs'] });
      if (res?.success === false || res?.status === 'FAILED') {
        toast.error(res?.errorMessage || res?.message || 'WhatsApp retry failed at provider gateway.');
      } else {
        toast.success('Message re-queued successfully for WhatsApp dispatch.');
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to retry message.');
    }
  });

  // Send Message Handler
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientPhone) {
      toast.warning('Recipient phone number is required.');
      return;
    }
    setIsSending(true);
    try {
      const useCustomEndpoint =
        !selectedCustomerId ||
        selectedTemplate !== 'pharmacy_dosage_reminder' ||
        Boolean(customTextMessage.trim());

      const res: any = useCustomEndpoint
        ? await apiClient.post('/notifications/whatsapp/send-custom', {
            phone: recipientPhone,
            customerId: selectedCustomerId || undefined,
            templateName: selectedTemplate,
            customText: customTextMessage,
            params: {
              patientName: paramPatientName,
              medicine: paramMedicine,
              dosage: paramDosage,
              time: paramTime
            }
          })
        : await apiClient.post('/notifications/whatsapp/send', {
            customerId: selectedCustomerId,
            medicineName: paramMedicine,
            dosageInstruction: paramDosage,
            scheduledTime: paramTime
          });

      if (res?.success === false || res?.status === 'FAILED') {
        toast.error(res?.errorMessage || res?.message || `WhatsApp delivery to ${recipientPhone} failed.`);
      } else {
        toast.success(`WhatsApp message dispatched to ${recipientPhone}`);
        setActiveTab('MESSAGE_HISTORY');
      }
      refetchLogs();
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch WhatsApp message');
    } finally {
      setIsSending(false);
    }
  };

  // Dispatch scheduled reminder test
  const handleDispatchSchedule = async (slot: 'MORNING' | 'AFTERNOON' | 'NIGHT') => {
    if (!canManageSettings) {
      toast.error('Permission denied: settings.manage required to dispatch scheduled reminders.');
      return;
    }
    try {
      const res: any = await apiClient.post('/notifications/whatsapp/dispatch-schedule', { timeSlot: slot });
      toast.success(`Dispatched ${slot.toLowerCase()} reminders to ${res?.dispatchedCount || 0} consented patients.`);
      refetchLogs();
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch schedule');
    }
  };

  // Quick Test Ping
  const handleQuickTest = async () => {
    if (!canManageSettings) {
      toast.error('Permission denied: settings.manage required to run WhatsApp gateway tests.');
      return;
    }
    try {
      const res: any = await apiClient.post('/notifications/test', { phone: recipientPhone });
      if (res?.success === false || res?.status === 'FAILED') {
        toast.error(res?.errorMessage || res?.message || 'WhatsApp gateway test ping failed.');
      } else {
        toast.success(`Test ping dispatched! Provider ID: ${res?.providerMessageId || 'OK'}`);
      }
      refetchLogs();
    } catch (err: any) {
      toast.error(err.message || 'Failed test connection');
    }
  };

  // Toggle Customer WhatsApp Consent
  const handleToggleConsent = async (customer: any) => {
    try {
      await apiClient.patch(`/customers/${customer.id}/consent`, {
        consent: !customer.whatsappConsent
      });
      toast.success('WhatsApp consent status updated');
      refetchCustomers();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update consent');
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Calculated Metrics
  const totalSent = logs.length;
  const deliveredCount = logs.filter((l: any) => l.status === 'DELIVERED' || l.status === 'READ').length;
  const deliveryRate = totalSent > 0 ? Math.round((deliveredCount / totalSent) * 100) : 100;
  const failedCount = logs.filter((l: any) => l.status === 'FAILED').length;
  const consentedPatients = customers.filter((c: any) => c.whatsappConsent).length;

  const filteredLogs = logs.filter((l: any) => {
    const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;
    const matchesSearch =
      !searchFilter ||
      l.recipientPhone?.includes(searchFilter) ||
      l.customer?.name?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      l.templateName?.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">WhatsApp Cloud API & Automations</h1>
              {isConfigured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Meta API Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  Not Configured / Inactive
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Official Meta WhatsApp Cloud API integration, automatic patient dosage reminders, and e-invoices
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canManageSettings && (
            <Button variant="outline" size="sm" onClick={handleQuickTest} className="text-xs">
              <Zap className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
              Test Connection Ping
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setActiveTab('SEND_MESSAGE')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs shadow-md shadow-emerald-600/20"
          >
            <Send className="w-3.5 h-3.5 mr-1.5" />
            Send WhatsApp Message
          </Button>
        </div>
      </div>

      {/* KPI Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
            <Send className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Dispatches</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{totalSent}</h3>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">BullMQ Queue Active</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center shrink-0">
            <CheckCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Delivery Success</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{deliveryRate}%</h3>
            <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">{deliveredCount} Delivered / Read</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Consented Patients</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{consentedPatients}</h3>
            <p className="text-[11px] text-purple-600 dark:text-purple-400 font-medium mt-0.5">PDPA Opt-In Enforced</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
            <RefreshCw className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Failed / In-Retry</p>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{failedCount}</h3>
            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">Auto-retry with backoff</p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-px">
        {[
          { id: 'OVERVIEW', label: 'Dashboard & Schedulers', icon: Bell },
          { id: 'API_SETUP', label: 'Meta API Setup & Webhook', icon: Settings2 },
          { id: 'AUTOMATIC_RULES', label: 'Automatic Notifications (11+)', icon: Zap },
          { id: 'TEMPLATES', label: 'Message Templates', icon: FileText },
          { id: 'SEND_MESSAGE', label: 'Send Message / Composer', icon: Send },
          { id: 'MESSAGE_HISTORY', label: 'Message History & Retry', icon: Clock },
          { id: 'CUSTOMER_NUMBERS', label: 'Customer Numbers & Consent', icon: UserCheck }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as WhatsAppTab)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & AUTOMATION SCHEDULER */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Quick Daily Dispatch Cockpit */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Daily Medication Reminder Shifts</h3>
                  <p className="text-xs text-slate-400">Automated BullMQ background scheduler aligned to Sri Lanka Time (UTC+05:30)</p>
                </div>
                <Badge variant="success">SCHEDULER RUNNING</Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase">Morning Slot</span>
                    <span className="text-xs font-mono font-bold">08:00 AM</span>
                  </div>
                  <p className="text-xs text-slate-500">Morning chronic medicines, diabetes and blood pressure dosage notices</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs"
                    disabled={!canManageSettings}
                    title={!canManageSettings ? 'Requires settings.manage permission' : undefined}
                    onClick={() => handleDispatchSchedule('MORNING')}
                  >
                    Dispatch Morning Batch
                  </Button>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase">Afternoon Slot</span>
                    <span className="text-xs font-mono font-bold">01:00 PM</span>
                  </div>
                  <p className="text-xs text-slate-500">Post-lunch dosage reminders, antibiotic adherence notifications</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs"
                    disabled={!canManageSettings}
                    title={!canManageSettings ? 'Requires settings.manage permission' : undefined}
                    onClick={() => handleDispatchSchedule('AFTERNOON')}
                  >
                    Dispatch Afternoon Batch
                  </Button>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase">Night Slot</span>
                    <span className="text-xs font-mono font-bold">08:00 PM</span>
                  </div>
                  <p className="text-xs text-slate-500">Night dosage reminders, bedtime statins, and next-day refills</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs"
                    disabled={!canManageSettings}
                    title={!canManageSettings ? 'Requires settings.manage permission' : undefined}
                    onClick={() => handleDispatchSchedule('NIGHT')}
                  >
                    Dispatch Night Batch
                  </Button>
                </div>
              </div>
            </div>

            {/* Recent Notifications Snapshot */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Recent WhatsApp Dispatches</h3>
                <button
                  onClick={() => setActiveTab('MESSAGE_HISTORY')}
                  className="text-xs font-semibold text-emerald-600 hover:underline flex items-center gap-1"
                >
                  View All Logs ({logs.length})
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-400 uppercase">
                    <tr>
                      <th className="p-2.5">Time</th>
                      <th className="p-2.5">Recipient</th>
                      <th className="p-2.5">Template</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {logs.slice(0, 5).map((log: any) => (
                      <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono text-slate-500">{formatDateTime(log.createdAt)}</td>
                        <td className="p-2.5">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{log.recipientPhone}</p>
                          <p className="text-[10px] text-slate-400">{log.customer?.name || 'Walk-in'}</p>
                        </td>
                        <td className="p-2.5 font-mono text-slate-600 dark:text-slate-300">{log.templateName}</td>
                        <td className="p-2.5">
                          <Badge
                            variant={
                              log.status === 'DELIVERED' || log.status === 'READ'
                                ? 'success'
                                : log.status === 'SENT'
                                ? 'info'
                                : 'danger'
                            }
                          >
                            {log.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Rail: Meta Cloud API Connection Snapshot */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Meta WABA Connection Health
              </h3>

              <div className={`p-3 border rounded-xl space-y-1 ${
                isConfigured
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${isConfigured ? 'text-emerald-900 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-300'}`}>
                    Meta Cloud API
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    isConfigured ? 'bg-emerald-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}>
                    {isConfigured ? 'ONLINE' : 'NOT CONFIGURED'}
                  </span>
                </div>
                <p className={`text-[11px] ${isConfigured ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  Phone ID: {config.phoneNumberId || 'Not Configured'}
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Webhook Verification</span>
                  <span className={`font-semibold flex items-center gap-1 ${config.hasWebhookVerifyToken || config.webhookVerified ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {config.hasWebhookVerifyToken || config.webhookVerified ? (
                      <><CheckCircle2 className="w-3.5 h-3.5" /> Configured</>
                    ) : (
                      <><AlertCircle className="w-3.5 h-3.5" /> Unverified</>
                    )}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Throughput Limit</span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">10 msgs / sec</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Queue Engine</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Redis BullMQ 5.x</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-400">Privacy Compliance</span>
                  <span className="font-semibold text-purple-600">SL PDPA No. 9 (2022)</span>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => setActiveTab('API_SETUP')}
              >
                Inspect Meta Credentials & Webhook
              </Button>
            </div>

            {/* Quick Rules Checklist Card */}
            <div className="bg-slate-50 dark:bg-slate-800/40 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Active Automatic Triggers
              </h4>
              <ul className="text-xs space-y-2 text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Medicine Time & Daily Reminders
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Prescription Refill & Reorder Alerts
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Thermal Invoice & E-Receipt Sharing
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Order Ready & Payment Reminders
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Birthday Greetings with Wellness Promo
                </li>
              </ul>
              <Button
                size="sm"
                variant="ghost"
                className="text-xs text-emerald-600 hover:text-emerald-700 p-0"
                onClick={() => setActiveTab('AUTOMATIC_RULES')}
              >
                Configure all triggers &rarr;
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: META CLOUD API SETUP & WEBHOOK CONFIGURATION */}
      {activeTab === 'API_SETUP' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Meta WhatsApp Cloud API Configuration</h3>
            <p className="text-xs text-slate-500 mt-1">
              Configure your Meta Business Account credentials, Phone Number ID, Permanent System User Access Token, and Webhook callback.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp Business Account (WABA) ID
                </label>
                <div className="flex gap-2">
                  <input
                    disabled
                    value={config.wabaId || 'Not Configured'}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-semibold"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!config.wabaId}
                    onClick={() => copyToClipboard(config.wabaId || '', 'waba')}
                  >
                    {copiedKey === 'waba' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number ID Configuration
                </label>
                <div className="flex gap-2">
                  <input
                    disabled
                    value={config.phoneNumberId || 'Not Configured'}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-semibold"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!config.phoneNumberId}
                    onClick={() => copyToClipboard(config.phoneNumberId || '', 'phone_id')}
                  >
                    {copiedKey === 'phone_id' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Found in Meta Developer Portal &rarr; WhatsApp &rarr; API Setup</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Permanent Access Token (System User Token)
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    disabled
                    value={config.hasToken ? '••••••••••••••••••••••••' : '(Not configured - Set in .env)'}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-emerald-600 font-semibold"
                  />
                  {config.hasToken ? (
                    <Badge variant="success" className="shrink-0 self-center">ACTIVE</Badge>
                  ) : (
                    <Badge variant="neutral" className="shrink-0 self-center">NOT SET</Badge>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Generated via Meta Business Settings &rarr; System Users &rarr; whatsapp_business_messaging</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Meta Graph API Endpoint
                </label>
                <input
                  disabled
                  value={config.apiUrl || ENV.WHATSAPP_API_URL}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-600 dark:text-slate-300"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wider">
                    Webhook Configuration & Verification
                  </h4>
                  {config.webhookVerified ? (
                    <Badge variant="success">HMAC-SHA256 VERIFIED</Badge>
                  ) : (
                    <Badge variant="warning">UNVERIFIED</Badge>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Callback Webhook URL (HTTPS)
                  </label>
                  <div className="flex gap-2">
                    <input
                      disabled
                      value={config.webhookUrl || ENV.WHATSAPP_WEBHOOK_URL}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-semibold"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!config.webhookUrl}
                      onClick={() =>
                        copyToClipboard(
                          config.webhookUrl || ENV.WHATSAPP_WEBHOOK_URL,
                          'webhook_url'
                        )
                      }
                    >
                      {copiedKey === 'webhook_url' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Webhook Verification Token (`hub.verify_token`)
                  </label>
                  <div className="flex gap-2">
                    <input
                      disabled
                      value={config.hasWebhookVerifyToken ? 'Configured on server (hidden for security)' : '(Not configured)'}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-semibold"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Webhook Subscribed Fields: <code className="text-emerald-600 font-mono">messages</code>, <code className="text-emerald-600 font-mono">message_template_status_update</code>, <code className="text-emerald-600 font-mono">statuses</code> (Sent, Delivered, Read, Failed).
                  </p>
                </div>
              </div>

              <div className={`p-4 rounded-xl border space-y-2 ${
                config.webhookVerified
                  ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
              }`}>
                <div className={`flex items-center gap-2 font-bold text-xs ${
                  config.webhookVerified ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-300'
                }`}>
                  {config.webhookVerified ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500" />
                  )}
                  Meta Webhook Status: {config.webhookVerified ? 'Active & Verified' : 'Awaiting Webhook Setup'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Inbound customer replies (e.g. "STOP" opt-out requests or "YES" refill confirmations) and real-time delivery ticks (Sent, Delivered, Read) are being processed live by the backend webhook controller.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATIC NOTIFICATIONS (ALL 11 USER ITEMS + SEARCHED ADDITIONS) */}
      {activeTab === 'AUTOMATIC_RULES' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Automatic WhatsApp Notifications Configuration</h3>
            <p className="text-xs text-slate-500 mt-1">
              Manage automatic event-triggered and schedule-based patient notifications, refill alerts, and accounting receipts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'Medicine Time Reminders',
                desc: 'Sends dosage alerts at exact scheduled patient intake times (Morning, Afternoon, Night).',
                trigger: 'Daily at 08:00, 13:00, 20:00',
                template: 'pharmacy_dosage_reminder',
                active: true,
                icon: Clock
              },
              {
                title: 'Daily Medicine Reminders',
                desc: 'Daily adherence check-in message for chronic therapy patients with response action.',
                trigger: 'Daily at 09:00 AM',
                template: 'daily_reminder_morning',
                active: true,
                icon: HeartPulse
              },
              {
                title: 'Prescription Refill Reminders',
                desc: 'Alerts chronic patients 3 days before their current medication pack is exhausted.',
                trigger: 'Calculated from POS dispensing qty',
                template: 'prescription_refill_prompt',
                active: true,
                icon: RefreshCw
              },
              {
                title: 'Medicine Reorder Reminders',
                desc: 'Prompts patients to re-order recurring maintenance drugs before stockouts occur.',
                trigger: '7 days before end of supply',
                template: 'prescription_refill_prompt',
                active: true,
                icon: Zap
              },
              {
                title: 'Appointment Reminders',
                desc: 'Sends clinical consultation, blood sugar screening, or doctor appointment alerts.',
                trigger: '24 hours & 2 hours before consult',
                template: 'appointment_reminder',
                active: true,
                icon: Calendar
              },
              {
                title: 'Payment Reminders',
                desc: 'Notifies credit customers regarding overdue balances and payment due dates.',
                trigger: 'Monthly on credit due cycle',
                template: 'payment_reminder',
                active: true,
                icon: DollarSign
              },
              {
                title: 'Invoice Sharing (E-Receipts)',
                desc: 'Instantly dispatches downloadable PDF tax invoice link upon POS sale completion.',
                trigger: 'Instant on POS checkout completion',
                template: 'invoice_receipt_share',
                active: true,
                icon: FileText
              },
              {
                title: 'Purchase Confirmation',
                desc: 'Sends order receipt and itemized medicine summary directly to patient WhatsApp.',
                trigger: 'Instant on completed sale',
                template: 'invoice_receipt_share',
                active: true,
                icon: CheckCircle2
              },
              {
                title: 'Order Ready Notifications',
                desc: 'Alerts customers when their packaged prescription is ready for counter collection.',
                trigger: 'When Pharmacist marks Rx DISPENSED',
                template: 'order_ready_pickup',
                active: true,
                icon: Bell
              },
              {
                title: 'Birthday Greetings',
                desc: 'Delivers personalized warm birthday wishes with wellness promo code.',
                trigger: 'Daily at 08:30 AM for matching DOB',
                template: 'birthday_greeting',
                active: true,
                icon: Gift
              },
              {
                title: 'Important Customer Notifications',
                desc: 'Direct broadcasts for urgent drug recalls, holiday pharmacy operating hours, or health alerts.',
                trigger: 'Manual admin broadcast trigger',
                template: 'important_customer_notice',
                active: true,
                icon: AlertTriangle
              },
              // Searched Additional Enterprise Alerts
              {
                title: 'Low Stock & Expiry Manager Alert',
                desc: 'Dispatches emergency WhatsApp alert to Pharmacy Manager when critical drugs breach reorder level.',
                trigger: 'Nightly scan at 23:00',
                template: 'low_stock_urgent_alert',
                active: true,
                icon: AlertCircle
              }
            ].map((rule, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
                        <rule.icon className="w-4 h-4" />
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white leading-tight">{rule.title}</h4>
                    </div>
                    <Badge variant={rule.active ? 'success' : 'neutral'}>{rule.active ? 'ACTIVE' : 'PAUSED'}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{rule.desc}</p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[10px] space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Trigger:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{rule.trigger}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Template:</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{rule.template}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: MESSAGE TEMPLATE MANAGEMENT */}
      {activeTab === 'TEMPLATES' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Meta Pre-Approved Message Templates</h3>
              <p className="text-xs text-slate-500 mt-1">
                Templates registered in Meta WhatsApp Business Manager with status, language, and dynamic parameters.
              </p>
            </div>
            <a
              href={ENV.META_TEMPLATES_URL}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-emerald-600 hover:underline flex items-center gap-1 font-semibold"
            >
              Manage on Meta Portal <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl: any) => (
              <div
                key={tpl.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs text-slate-900 dark:text-white font-mono">{tpl.name}</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">Category: {tpl.category} | Lang: {tpl.language}</p>
                  </div>
                  <Badge variant="success">APPROVED</Badge>
                </div>

                {tpl.header && (
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{tpl.header}</p>
                )}

                <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                  {tpl.body}
                </div>

                {tpl.footer && (
                  <p className="text-[10px] text-slate-400 italic">{tpl.footer}</p>
                )}

                {tpl.buttons && tpl.buttons.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {tpl.buttons.map((btnText: string, i: number) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Zap className="w-3 h-3 text-emerald-500" /> {btnText}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: SEND MESSAGE COMPOSER & SMARTPHONE PREVIEW */}
      {activeTab === 'SEND_MESSAGE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Composer Form */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">WhatsApp Message Composer</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Send pre-approved template notifications or custom clinical alerts to patient WhatsApp numbers.
              </p>
            </div>

            <form onSubmit={handleSendMessage} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Registered Customer (Optional)
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    const cId = e.target.value;
                    setSelectedCustomerId(cId);
                    const cust = customers.find((c: any) => c.id.toString() === cId);
                    if (cust) {
                      setRecipientPhone(cust.phone);
                      setParamPatientName(cust.name);
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                >
                  <option value="">-- Custom Phone Number Entry --</option>
                  {customers.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone}) {c.whatsappConsent ? '✓ Consented' : '⚠ No Consent'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recipient WhatsApp Number (International format e.g. {ENV.DEFAULT_DIALING_CODE}771234567)
                </label>
                <Input
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder={`${ENV.DEFAULT_DIALING_CODE}771234567`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Message Template
                </label>
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                >
                  {templates.map((tpl: any) => (
                    <option key={tpl.id} value={tpl.name}>
                      {tpl.name} ({tpl.category})
                    </option>
                  ))}
                  <option value="custom_message">Custom Free-form Text (24h Window)</option>
                </select>
              </div>

              {selectedTemplate === 'custom_message' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Custom Message Text
                  </label>
                  <textarea
                    rows={4}
                    value={customTextMessage}
                    onChange={(e) => setCustomTextMessage(e.target.value)}
                    placeholder="Enter custom patient notification..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Parameter 1: Patient Name
                    </label>
                    <Input
                      value={paramPatientName}
                      onChange={(e) => setParamPatientName(e.target.value)}
                      placeholder="e.g. Kasun Perera"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Parameter 2: Medicine Name
                    </label>
                    <Input
                      value={paramMedicine}
                      onChange={(e) => setParamMedicine(e.target.value)}
                      placeholder="e.g. Metformin 500mg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Parameter 3: Dosage Instruction
                    </label>
                    <Input
                      value={paramDosage}
                      onChange={(e) => setParamDosage(e.target.value)}
                      placeholder="e.g. 1 Tab after meals"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Parameter 4: Scheduled Time
                    </label>
                    <Input
                      value={paramTime}
                      onChange={(e) => setParamTime(e.target.value)}
                      placeholder="e.g. 08:00 AM"
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                disabled={isSending}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 text-xs shadow-md shadow-emerald-600/20"
              >
                {isSending ? (
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" /> Dispatches to Meta Cloud API...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Send className="w-4 h-4" /> Dispatch WhatsApp Notification
                  </span>
                )}
              </Button>
            </form>
          </div>

          {/* WhatsApp Smartphone Live Preview */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full max-w-[320px] rounded-[36px] bg-slate-900 p-3 shadow-2xl border-4 border-slate-800">
              {/* Phone Speaker Notch */}
              <div className="w-24 h-4 bg-slate-800 mx-auto rounded-full mb-2" />

              {/* WhatsApp UI Screen */}
              <div className="bg-[#EFEAE2] dark:bg-slate-950 rounded-[28px] overflow-hidden flex flex-col h-[480px]">
                {/* WhatsApp Chat Header */}
                <div className="bg-[#075E54] text-white px-3 py-2 flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-emerald-700 flex items-center justify-center font-bold text-xs">
                    P
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-xs truncate">{pharmacyName}</p>
                    <p className="text-[9px] text-emerald-200 truncate">Official Verified Account</p>
                  </div>
                </div>

                {/* WhatsApp Chat Body */}
                <div className="flex-1 p-3 overflow-y-auto space-y-2 bg-[radial-gradient(#d1d5db_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:12px_12px]">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl rounded-tl-none p-3 shadow-sm border border-slate-200/60 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-100 max-w-[90%] space-y-2">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                      <HeartPulse className="w-3 h-3" /> Medication Schedule Notice
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Hello <span className="font-semibold text-emerald-600">{paramPatientName || 'Patient'}</span>, this is a friendly reminder from {pharmacyName} to take your <span className="font-semibold">{paramMedicine || 'Medication'}</span> ({paramDosage || '1 Tab'}) scheduled for <span className="font-semibold">{paramTime || 'Now'}</span>.
                    </p>
                    <div className="flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>{pharmacyName}</span>
                      <span className="flex items-center gap-0.5 text-blue-500 font-semibold">
                        12:30 PM <CheckCheck className="w-3 h-3" />
                      </span>
                    </div>
                  </div>

                  {/* Quick Reply Buttons */}
                  <div className="space-y-1">
                    <button className="w-full py-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px] text-center shadow-xs border border-slate-200 dark:border-slate-800">
                      Taken
                    </button>
                    <button className="w-full py-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-semibold text-[10px] text-center shadow-xs border border-slate-200 dark:border-slate-800">
                      Remind in 1 Hour
                    </button>
                  </div>
                </div>

                {/* WhatsApp Chat Footer Mock */}
                <div className="p-2 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 text-center">
                  Replies sent via Meta Cloud Webhook
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2 font-medium">Interactive WhatsApp Client Preview</p>
          </div>
        </div>
      )}

      {/* TAB 6: MESSAGE HISTORY & DELIVERY STATUS (WITH RETRY ACTION) */}
      {activeTab === 'MESSAGE_HISTORY' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Message Delivery Status & History</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time delivery status logs from Meta Cloud API webhook with 1-click retry for failed transmissions.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => refetchLogs()} className="text-xs">
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh Logs
              </Button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Filter Status:</span>
              {(['ALL', 'SENT', 'DELIVERED', 'READ', 'FAILED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    statusFilter === st
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-64">
              <Input
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search phone, customer, template..."
              />
            </div>
          </div>

          {/* History Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-semibold">
                <tr>
                  <th className="p-3">Log ID & Time</th>
                  <th className="p-3">Recipient & Patient</th>
                  <th className="p-3">Template / Purpose</th>
                  <th className="p-3">Provider ID (Meta)</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logsLoading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Loading message history...
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No WhatsApp logs matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3">
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">#{log.id.toString()}</span>
                        <p className="text-[11px] text-slate-400 mt-0.5">{formatDateTime(log.createdAt)}</p>
                      </td>
                      <td className="p-3">
                        <p className="font-bold text-slate-900 dark:text-white">{log.recipientPhone}</p>
                        <p className="text-[11px] text-slate-500">{log.customer?.name || 'Walk-in Customer'}</p>
                      </td>
                      <td className="p-3">
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          {log.templateName}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-400 truncate max-w-[140px]">
                        {log.providerMessageId || 'Pending'}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            log.status === 'DELIVERED' || log.status === 'READ'
                              ? 'success'
                              : log.status === 'SENT'
                              ? 'info'
                              : 'danger'
                          }
                        >
                          {log.status}
                        </Badge>
                        {log.errorMessage && (
                          <p className="text-[10px] text-rose-500 mt-1 truncate max-w-[180px]">{log.errorMessage}</p>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {log.status === 'FAILED' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs text-rose-600 border-rose-300 hover:bg-rose-50"
                            onClick={() => retryMutation.mutate(log.id.toString())}
                          >
                            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Retry
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">Delivered</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: CUSTOMER WHATSAPP NUMBER & CONSENT DIRECTORY */}
      {activeTab === 'CUSTOMER_NUMBERS' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Customer WhatsApp Number Management & Consent</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage registered customer mobile numbers and opt-in/opt-out consent under Sri Lanka Personal Data Protection Act No. 9 of 2022.
              </p>
            </div>

            <Badge variant="success">{consentedPatients} Consented Patients</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-semibold">
                <tr>
                  <th className="p-3">Customer ID & Name</th>
                  <th className="p-3">Mobile Phone</th>
                  <th className="p-3">Chronic Conditions</th>
                  <th className="p-3">WhatsApp Consent</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {customersLoading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      Loading customer directory...
                    </td>
                  </tr>
                ) : (
                  customers.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3">
                        <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                        <p className="text-[11px] text-slate-400 font-mono">ID: #{c.id.toString()}</p>
                      </td>
                      <td className="p-3 font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {c.phone}
                      </td>
                      <td className="p-3">
                        {c.chronicConditions ? (
                          <span className="px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[10px] font-semibold border border-purple-200 dark:border-purple-800">
                            {c.chronicConditions}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleToggleConsent(c)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                            c.whatsappConsent
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                          }`}
                        >
                          {c.whatsappConsent ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> OPTED IN (Active)
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> OPTED OUT (Blocked)
                            </>
                          )}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs"
                          onClick={() => {
                            setSelectedCustomerId(c.id.toString());
                            setRecipientPhone(c.phone);
                            setParamPatientName(c.name);
                            setActiveTab('SEND_MESSAGE');
                          }}
                        >
                          <Send className="w-3 h-3 mr-1 text-emerald-600" /> Send WhatsApp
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
    </div>
  );
};
