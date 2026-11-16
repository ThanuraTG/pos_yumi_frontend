import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, CheckCircle2, AlertCircle, ShoppingCart, Eye, User, Stethoscope } from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatDateTime, formatDate } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { useCartStore } from '../stores/useCartStore';
import { toast } from '../stores/useToastStore';

export const PrescriptionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { setCustomer, setPrescription } = useCartStore();
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isIntakeModalOpen, setIsIntakeModalOpen] = useState(false);
  const [selectedRx, setSelectedRx] = useState<any>(null);

  // Form fields
  const [patientId, setPatientId] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [doctorSlmcNo, setDoctorSlmcNo] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState(new Date().toISOString().slice(0, 10));
  const [imageAttachmentUrl, setImageAttachmentUrl] = useState('');
  const [totalRefills, setTotalRefills] = useState('1');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load Prescriptions
  const { data: prescriptions = [], isLoading, refetch } = useQuery({
    queryKey: ['prescriptions-list', activeTab, search],
    queryFn: async () => {
      let url = '/prescriptions';
      const params = new URLSearchParams();
      if (activeTab !== 'ALL') params.append('status', activeTab);
      if (search) params.append('search', search);
      const queryString = params.toString();
      if (queryString) url += `?${queryString}`;
      return (await apiClient.get(url)) || [];
    }
  });

  // Load Customers to pick patient
  const { data: customers = [] } = useQuery({
    queryKey: ['customers-for-rx'],
    queryFn: async () => (await apiClient.get('/customers')) || []
  });

  const handleCreatePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !doctorName) {
      toast.warning('Patient and Doctor name are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.post('/prescriptions', {
        patientId,
        doctorName,
        doctorSlmcNo: doctorSlmcNo || undefined,
        prescriptionDate,
        imageAttachmentUrl: imageAttachmentUrl || undefined,
        totalRefills: parseInt(totalRefills) || 1,
        clinicalNotes: clinicalNotes || undefined
      });
      setIsIntakeModalOpen(false);
      setPatientId('');
      setDoctorName('');
      setDoctorSlmcNo('');
      setImageAttachmentUrl('');
      setClinicalNotes('');
      toast.success('Prescription recorded successfully');
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to record prescription');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePushToPos = (rx: any) => {
    const custId = rx.patient?.customerId ? String(rx.patient.customerId) : null;
    const custName = rx.patient?.fullName || rx.patient?.customer?.name || 'Rx Patient';
    setCustomer(custId, custName);
    setPrescription(String(rx.id));
    navigate('/pos');
  };

  const handleVerify = async (id: string) => {
    try {
      await apiClient.patch(`/prescriptions/${id}/verify`, {});
      toast.success('Prescription verified by pharmacist');
      refetch();
      if (selectedRx?.id === id) {
        setSelectedRx((prev: any) => ({ ...prev, status: 'VERIFIED' }));
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to verify prescription');
    }
  };

  const pendingCount = prescriptions.filter((p: any) => p.status === 'PENDING_REVIEW').length;
  const verifiedCount = prescriptions.filter((p: any) => p.status === 'VERIFIED').length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Prescription Intake & Verification</h2>
          <p className="text-xs text-slate-500">
            Digitize prescriptions, verify Doctor SLMC numbers, monitor refill counters, and dispense at POS
          </p>
        </div>
        <Button onClick={() => setIsIntakeModalOpen(true)} className="gap-2 self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          <span>New Prescription Intake</span>
        </Button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Pending Pharmacist Review</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-2xl font-bold text-amber-500">{pendingCount}</p>
            <span className="text-xs text-slate-400">Awaiting clinical check</span>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Verified & Ready to Dispense</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-2xl font-bold text-emerald-600">{verifiedCount}</p>
            <span className="text-xs text-slate-400">Approved prescriptions</span>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Total Recorded</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{prescriptions.length}</p>
        </div>
      </div>

      {/* Tabs and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
          {['ALL', 'PENDING_REVIEW', 'VERIFIED', 'DISPENSED', 'PARTIALLY_DISPENSED'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === tab
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              {tab.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <input
            type="text"
            placeholder="Search Rx #, doctor, patient..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-3 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Prescriptions List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Rx Code</th>
                <th className="px-6 py-3.5">Patient Name</th>
                <th className="px-6 py-3.5">Doctor & SLMC #</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5 text-center">Refills</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    Loading prescriptions...
                  </td>
                </tr>
              ) : prescriptions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    No prescriptions found.
                  </td>
                </tr>
              ) : (
                prescriptions.map((rx: any) => (
                  <tr key={rx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                      {rx.prescriptionCode}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {rx.patient?.fullName || rx.patient?.customer?.name || 'Walk-in Patient'}
                      </div>
                      <div className="text-slate-400 text-xs">{rx.patient?.customer?.phone}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{rx.doctorName}</div>
                      <div className="text-slate-400 text-xs font-mono">{rx.doctorSlmcNo || 'No SLMC recorded'}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-500">{formatDate(rx.prescriptionDate)}</td>
                    <td className="px-6 py-4 text-center font-mono">
                      <span className="font-bold text-slate-900 dark:text-white">{rx.dispensedRefills}</span>
                      <span className="text-slate-400"> / {rx.totalRefills}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {rx.status === 'VERIFIED' ? (
                        <Badge variant="success">Verified</Badge>
                      ) : rx.status === 'PENDING_REVIEW' ? (
                        <Badge variant="warning">Pending Review</Badge>
                      ) : rx.status === 'DISPENSED' ? (
                        <Badge variant="neutral">Dispensed</Badge>
                      ) : (
                        <Badge variant="neutral">{rx.status}</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <Button variant="secondary" size="sm" onClick={() => setSelectedRx(rx)}>
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Details
                      </Button>
                      {rx.status === 'PENDING_REVIEW' && (
                        <Button variant="primary" size="sm" onClick={() => handleVerify(rx.id)}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Verify
                        </Button>
                      )}
                      {(rx.status === 'VERIFIED' || rx.status === 'PENDING_REVIEW') && (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="text-emerald-600 border-emerald-300 hover:bg-emerald-50"
                          onClick={() => handlePushToPos(rx)}
                          title="Dispense at POS counter"
                        >
                          <ShoppingCart className="w-3.5 h-3.5 mr-1" />
                          Push to POS
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Intake Modal */}
      <Modal
        isOpen={isIntakeModalOpen}
        onClose={() => setIsIntakeModalOpen(false)}
        title="Prescription Clinical Intake"
        maxWidth="lg"
      >
        <form onSubmit={handleCreatePrescription} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Patient / Customer *
              </label>
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">-- Choose Patient --</option>
                {customers.map((c: any) => (
                  <option key={c.id} value={c.patients?.[0]?.id || c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Doctor Name *"
              required
              placeholder="e.g. Dr. K. Wickramasinghe"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Doctor SLMC Reg #"
              placeholder="e.g. SLMC 14920"
              value={doctorSlmcNo}
              onChange={(e) => setDoctorSlmcNo(e.target.value)}
            />
            <Input
              label="Prescription Date *"
              type="date"
              required
              value={prescriptionDate}
              onChange={(e) => setPrescriptionDate(e.target.value)}
            />
            <Input
              label="Allowed Refills"
              type="number"
              min="1"
              value={totalRefills}
              onChange={(e) => setTotalRefills(e.target.value)}
            />
          </div>

          <Input
            label="Prescription Photo URL / Attachment"
            placeholder="https://... or upload path"
            value={imageAttachmentUrl}
            onChange={(e) => setImageAttachmentUrl(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Prescribed Medicines & Dosage Instructions (Clinical Notes)
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Tab Metformin 500mg 1 bd pc x 30 days&#10;Tab Atorvastatin 20mg 1 nocte x 30 days"
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" type="button" onClick={() => setIsIntakeModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Prescription'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Prescription Details Modal */}
      {selectedRx && (
        <Modal
          isOpen={!!selectedRx}
          onClose={() => setSelectedRx(null)}
          title={`Prescription: ${selectedRx.prescriptionCode}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-slate-400 font-semibold">Patient</p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedRx.patient?.fullName || selectedRx.patient?.customer?.name}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-400 font-semibold">Doctor</p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedRx.doctorName}</p>
                <p className="text-slate-400">{selectedRx.doctorSlmcNo}</p>
              </div>
            </div>

            {selectedRx.imageAttachmentUrl && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-2 bg-slate-50 dark:bg-slate-800 text-center">
                <p className="text-slate-400 font-semibold mb-2">Prescription Scan / Photo</p>
                <img
                  src={selectedRx.imageAttachmentUrl}
                  alt="Prescription"
                  className="max-h-60 mx-auto rounded-lg object-contain"
                />
              </div>
            )}

            <div>
              <p className="font-bold text-slate-700 dark:text-slate-300">Prescription Instructions</p>
              <div className="mt-1 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl whitespace-pre-wrap font-mono text-slate-600 dark:text-slate-300">
                {selectedRx.clinicalNotes || 'No instructions provided.'}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              {selectedRx.status === 'PENDING_REVIEW' && (
                <Button variant="primary" onClick={() => handleVerify(selectedRx.id)}>
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  Approve / Verify Rx
                </Button>
              )}
              <Button variant="secondary" onClick={() => setSelectedRx(null)} className="ml-auto">
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

