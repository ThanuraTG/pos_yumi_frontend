import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { formatDateTime, formatDate } from '../../utils/date';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';
import {
  User,
  Phone,
  Mail,
  MapPin,
  ShieldAlert,
  HeartPulse,
  ShoppingBag,
  Pill,
  FileText,
  MessageSquare,
  DollarSign,
  Award,
  Sparkles,
  Calendar,
  Send,
  UserPlus,
  AlertTriangle,
  Clock,
  CheckCircle2
} from 'lucide-react';

interface PatientProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  onOpenSettleCredit: (customer: any) => void;
  onOpenAddPatient: (customerId: string) => void;
  onSuccess: () => void;
}

export const PatientProfileModal: React.FC<PatientProfileModalProps> = ({
  isOpen,
  onClose,
  customerId,
  onOpenSettleCredit,
  onOpenAddPatient,
  onSuccess
}) => {
  const [profileTab, setProfileTab] = useState<'OVERVIEW' | 'PURCHASES' | 'MEDICINES' | 'PRESCRIPTIONS' | 'WHATSAPP'>('OVERVIEW');

  // WhatsApp reminder state
  const [reminderMed, setReminderMed] = useState('');
  const [reminderDosage, setReminderDosage] = useState('1 Tablet after meals daily');
  const [reminderTime, setReminderTime] = useState('08:00 AM');
  const [isSendingReminder, setIsSendingReminder] = useState(false);

  // Fetch full customer & patient history
  const { data: customer, isLoading, refetch } = useQuery({
    queryKey: ['customer-profile-full', customerId],
    queryFn: async () => await apiClient.get(`/customers/${customerId}/history`),
    enabled: !!customerId && isOpen
  });

  if (!isOpen) return null;

  const patients = customer?.patients || [];
  const sales = customer?.sales || [];
  const notificationLogs = customer?.notificationLogs || [];

  // Flatten all medicines dispensed across sales
  const dispensedMedicines: any[] = [];
  sales.forEach((s: any) => {
    (s.items || []).forEach((item: any) => {
      dispensedMedicines.push({
        saleId: s.id,
        invoiceNumber: s.invoiceNumber,
        saleDate: s.createdAt,
        medicineName: item.medicine?.name || `Medicine #${item.medicineId}`,
        brandName: item.medicine?.brandName,
        strength: item.medicine?.strength,
        batchNumber: item.batch?.batchNumber || 'N/A',
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal
      });
    });
  });

  // Calculate Loyalty Points & Total Spend
  const totalSpend = sales.reduce((acc: number, s: any) => acc + Number(s.grandTotal || 0), 0);
  const loyaltyPoints = Math.floor(totalSpend / 100); // 1 point per 100 LKR
  const loyaltyTier =
    loyaltyPoints > 1000
      ? 'PLATINUM'
      : loyaltyPoints > 500
      ? 'GOLD'
      : loyaltyPoints > 200
      ? 'SILVER'
      : 'BRONZE';

  const outstandingBalance = Number(customer?.outstandingBalance || customer?.currentBalance || 0);

  // Check if any patient has drug allergies
  const hasAllergies = patients.some((p: any) => Boolean(p.knownAllergies));
  const allAllergies = patients
    .map((p: any) => p.knownAllergies)
    .filter(Boolean)
    .join(', ');

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderMed || !reminderDosage) {
      toast.warning('Please enter medicine name and dosage instruction');
      return;
    }
    setIsSendingReminder(true);
    try {
      await apiClient.post('/notifications/whatsapp/send', {
        customerId: customer.id,
        medicineName: reminderMed,
        dosageInstruction: reminderDosage,
        scheduledTime: reminderTime
      });
      toast.success(`WhatsApp refill reminder sent to ${customer.phone}`);
      setReminderMed('');
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to send WhatsApp reminder');
    } finally {
      setIsSendingReminder(false);
    }
  };

  const handleToggleConsent = async () => {
    try {
      await apiClient.patch(`/customers/${customer.id}/consent`, {
        consent: !customer.whatsappConsent
      });
      toast.success('WhatsApp consent status updated');
      refetch();
      onSuccess();
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle consent');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Patient & Customer Clinical Profile" maxWidth="3xl">
      {isLoading || !customer ? (
        <div className="py-16 text-center text-slate-400">Loading patient profile details...</div>
      ) : (
        <div className="space-y-4">
          {/* Top Banner: Allergy Alert (High Visibility) */}
          {hasAllergies && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-500 rounded-xl flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-rose-500 text-white rounded-lg">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-rose-800 dark:text-rose-200">
                    CRITICAL DRUG ALLERGY WARNING:
                  </h4>
                  <p className="text-xs font-bold text-rose-900 dark:text-rose-100 mt-0.5">
                    {allAllergies}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-900/60 px-2.5 py-1 rounded-full">
                Verify Before Dispensing
              </span>
            </div>
          )}

          {/* Customer Summary Header Card */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">{customer.name}</h3>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-full">
                  Customer #{customer.id}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 rounded-full flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  {loyaltyTier} Tier
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-slate-500">
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {customer.phone}
                </span>
                {customer.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {customer.email}
                  </span>
                )}
                {customer.address && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {customer.address}
                  </span>
                )}
              </div>
            </div>

            {/* Financial & Loyalty Quick Metrics */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Outstanding Credit</p>
                <p className={`font-mono font-bold text-sm ${outstandingBalance > 0 ? 'text-rose-600' : 'text-slate-600'}`}>
                  {formatLKR(outstandingBalance)}
                </p>
              </div>

              {outstandingBalance > 0 && (
                <Button
                  size="sm"
                  onClick={() => onOpenSettleCredit(customer)}
                  className="gap-1 text-xs bg-rose-600 hover:bg-rose-700 text-white"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Settle</span>
                </Button>
              )}

              <div className="text-right pl-3 border-l border-slate-200 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Loyalty Points</p>
                <p className="font-mono font-bold text-sm text-emerald-600">
                  {loyaltyPoints} pts
                </p>
              </div>
            </div>
          </div>

          {/* Profile Navigation Tabs */}
          <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
            {[
              { id: 'OVERVIEW', label: 'Clinical & Family Patients', icon: HeartPulse, count: patients.length },
              { id: 'PURCHASES', label: 'Purchase History', icon: ShoppingBag, count: sales.length },
              { id: 'MEDICINES', label: 'Medicine History', icon: Pill, count: dispensedMedicines.length },
              { id: 'PRESCRIPTIONS', label: 'Prescriptions', icon: FileText, count: (customer?.patients || []).reduce((a: number, p: any) => a + (p.prescriptions?.length || 0), 0) },
              { id: 'WHATSAPP', label: 'WhatsApp Refills', icon: MessageSquare, count: notificationLogs.length }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setProfileTab(tab.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    profileTab === tab.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Clinical & Family Patients */}
          {profileTab === 'OVERVIEW' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Registered Patients ({patients.length})
                </h4>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onOpenAddPatient(customer.id)}
                  className="gap-1.5 text-xs"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Add Family Member</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {patients.map((pat: any) => (
                  <div
                    key={pat.id}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5 shadow-sm"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h5 className="font-bold text-sm text-slate-900 dark:text-white">{pat.fullName}</h5>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {pat.gender || 'Unspecified'} • {pat.age ? `${pat.age} Years Old` : 'Age not recorded'}
                        </p>
                      </div>
                      <Badge variant="neutral">Patient #{pat.id}</Badge>
                    </div>

                    {/* Allergies Alert */}
                    {pat.knownAllergies ? (
                      <div className="p-2 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg text-xs flex items-center gap-1.5 text-rose-700 dark:text-rose-300 font-bold">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Allergies: {pat.knownAllergies}</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400">No known drug allergies.</div>
                    )}

                    {/* Chronic Conditions & Notes */}
                    {pat.chronicConditions && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">Conditions / Notes:</span>{' '}
                        {pat.chronicConditions}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Financial & WhatsApp Status Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-1.5 text-xs">
                  <h5 className="font-bold text-slate-700 dark:text-slate-200">Credit & Khata Details</h5>
                  <div className="flex justify-between text-slate-500">
                    <span>Credit Limit:</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {formatLKR(customer.creditLimit || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Outstanding Balance:</span>
                    <span className="font-mono font-bold text-rose-600">
                      {formatLKR(outstandingBalance)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Lifetime Purchases:</span>
                    <span className="font-mono font-bold text-emerald-600">
                      {formatLKR(totalSpend)}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <h5 className="font-bold text-slate-700 dark:text-slate-200">WhatsApp Automation</h5>
                    <button
                      onClick={handleToggleConsent}
                      className="text-[11px] text-emerald-600 font-bold hover:underline"
                    >
                      Toggle
                    </button>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Opt-In Consent:</span>
                    <Badge variant={customer.whatsappConsent ? 'success' : 'neutral'}>
                      {customer.whatsappConsent ? 'Consented' : 'Opted Out'}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Consented At:</span>
                    <span>{customer.consentAt ? formatDate(customer.consentAt) : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Total Reminders Sent:</span>
                    <span className="font-bold">{notificationLogs.length} Messages</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Customer Purchase History */}
          {profileTab === 'PURCHASES' && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Invoices & Sales Transactions ({sales.length})
              </h4>
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold uppercase sticky top-0">
                    <tr>
                      <th className="p-3">Invoice #</th>
                      <th className="p-3">Date</th>
                      <th className="p-3 text-center">Items</th>
                      <th className="p-3 text-right">Subtotal</th>
                      <th className="p-3 text-right">Discount</th>
                      <th className="p-3 text-right">Grand Total</th>
                      <th className="p-3 text-right">Amount Paid</th>
                      <th className="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sales.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-6 text-center text-slate-400">
                          No sales transactions recorded for this customer yet.
                        </td>
                      </tr>
                    ) : (
                      sales.map((s: any) => (
                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                            {s.invoiceNumber}
                          </td>
                          <td className="p-3 text-slate-500">{formatDate(s.createdAt)}</td>
                          <td className="p-3 text-center font-mono">{s.items?.length || 0}</td>
                          <td className="p-3 text-right font-mono text-slate-600">
                            {formatLKR(s.subtotal)}
                          </td>
                          <td className="p-3 text-right font-mono text-emerald-600">
                            {Number(s.discountAmount) > 0 ? `-${formatLKR(s.discountAmount)}` : '-'}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatLKR(s.grandTotal)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-600">
                            {formatLKR(s.amountPaid)}
                          </td>
                          <td className="p-3 text-center">
                            <Badge variant={s.status === 'COMPLETED' ? 'success' : 'neutral'}>
                              {s.status}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Patient Medicine History */}
          {profileTab === 'MEDICINES' && (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Dispensed Medicines Ledger ({dispensedMedicines.length} Items)
                </h4>
                <span className="text-[11px] text-slate-400">Review patient's therapeutic usage history</span>
              </div>

              <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold uppercase sticky top-0">
                    <tr>
                      <th className="p-3">Dispensed Date</th>
                      <th className="p-3">Medicine Description</th>
                      <th className="p-3">Batch Number</th>
                      <th className="p-3 text-right">Quantity</th>
                      <th className="p-3 text-right">Unit Price</th>
                      <th className="p-3 text-right">Total ({ENV.DEFAULT_CURRENCY})</th>
                      <th className="p-3">Invoice Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dispensedMedicines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-400">
                          No medicines have been dispensed to this customer yet.
                        </td>
                      </tr>
                    ) : (
                      dispensedMedicines.map((m: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-3 text-slate-500">{formatDate(m.saleDate)}</td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900 dark:text-white">{m.medicineName}</div>
                            {m.brandName && (
                              <div className="text-[10px] text-slate-400">
                                {m.brandName} • {m.strength || ''}
                              </div>
                            )}
                          </td>
                          <td className="p-3 font-mono text-slate-700 dark:text-slate-300 font-semibold">
                            {m.batchNumber}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {m.quantity}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-600">
                            {formatLKR(m.unitPrice)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatLKR(m.lineTotal)}
                          </td>
                          <td className="p-3 font-mono text-slate-500">{m.invoiceNumber}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: Prescriptions */}
          {profileTab === 'PRESCRIPTIONS' && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Prescriptions & Refills Ledger
              </h4>
              <div className="space-y-2">
                {patients.every((p: any) => !p.prescriptions || p.prescriptions.length === 0) ? (
                  <div className="p-8 text-center text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                    No prescriptions registered for this patient profile.
                  </div>
                ) : (
                  patients.map((pat: any) =>
                    (pat.prescriptions || []).map((rx: any) => (
                      <div
                        key={rx.id}
                        className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {rx.prescriptionCode}
                            </span>
                            <Badge variant={rx.status === 'DISPENSED' ? 'success' : 'warning'}>
                              {rx.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Dr. {rx.doctorName} (SLMC: {rx.doctorSlmcNo || 'N/A'}) • Date: {formatDate(rx.prescriptionDate)}
                          </p>
                          {rx.clinicalNotes && (
                            <p className="text-[11px] text-slate-400 mt-0.5">Notes: {rx.clinicalNotes}</p>
                          )}
                        </div>

                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Refills: {rx.dispensedRefills} / {rx.totalRefills}
                          </p>
                        </div>
                      </div>
                    ))
                  )
                )}
              </div>
            </div>
          )}

          {/* TAB 5: WhatsApp Refills & Reminders */}
          {profileTab === 'WHATSAPP' && (
            <div className="space-y-4">
              {/* Direct Send Form */}
              <form onSubmit={handleSendReminder} className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Send className="w-4 h-4 text-emerald-600" />
                  Dispatch On-Demand WhatsApp Refill / Dosage Reminder
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Medicine Name *
                    </label>
                    <input
                      required
                      placeholder="e.g. Metformin 500mg"
                      value={reminderMed}
                      onChange={(e) => setReminderMed(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Dosage Instructions *
                    </label>
                    <input
                      required
                      value={reminderDosage}
                      onChange={(e) => setReminderDosage(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Scheduled Time
                    </label>
                    <input
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <Button type="submit" size="sm" disabled={isSendingReminder} className="gap-1.5 text-xs">
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingReminder ? 'Dispatching...' : 'Send WhatsApp Reminder'}</span>
                  </Button>
                </div>
              </form>

              {/* Delivery Audit Logs */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Notification Delivery Ledger ({notificationLogs.length})
                </h5>
                <div className="overflow-x-auto max-h-[250px] overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold uppercase sticky top-0">
                      <tr>
                        <th className="p-2.5">Date & Time</th>
                        <th className="p-2.5">Template</th>
                        <th className="p-2.5">Medication / Details</th>
                        <th className="p-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {notificationLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-slate-400">
                            No notifications dispatched yet.
                          </td>
                        </tr>
                      ) : (
                        notificationLogs.map((log: any) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="p-2.5 text-slate-500">{formatDateTime(log.createdAt)}</td>
                            <td className="p-2.5 font-mono text-[11px] text-emerald-600">{log.templateName}</td>
                            <td className="p-2.5 text-slate-700 dark:text-slate-300">
                              {log.payload?.medicineName ? (
                                <span>
                                  <strong>{log.payload.medicineName}</strong> - {log.payload.dosage}
                                </span>
                              ) : (
                                <span>{log.payload?.reminderMessage || 'Alert'}</span>
                              )}
                            </td>
                            <td className="p-2.5 text-center">
                              <Badge variant={log.status === 'SENT' || log.status === 'DELIVERED' ? 'success' : 'neutral'}>
                                {log.status}
                              </Badge>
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

          {/* Footer Close */}
          <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="secondary" onClick={onClose}>
              Close Profile
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};

