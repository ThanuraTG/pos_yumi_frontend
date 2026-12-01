import React, { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  CheckCircle2,
  AlertCircle,
  ShoppingCart,
  Eye,
  User,
  Stethoscope,
  Camera,
  CameraOff,
  UploadCloud,
  Trash2,
  Printer,
  Maximize2,
  RefreshCw,
  Search,
  Phone,
  ShieldCheck,
  Pill,
  Calendar,
  Clock,
  X,
  UserCheck,
  UserPlus
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatDateTime, formatDate, formatLocalDate } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { useCartStore } from '../stores/useCartStore';
import { toast } from '../stores/useToastStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { ENV } from '../config/env';

interface PrescribedItem {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number | '';
  instructions: string;
}

function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const AuthorizedScanImg: React.FC<{ src: string; alt: string; className?: string }> = ({
  src,
  alt,
  className
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (!src) {
      setResolvedSrc('');
      return;
    }

    if (src.startsWith('data:') || src.startsWith('blob:')) {
      setResolvedSrc(src);
      return;
    }

    const scanMatch = src.match(/\/(?:api\/v1\/)?prescriptions\/scans\/([^/?#]+)$/) ||
      src.match(/\/uploads\/prescriptions\/([^/?#]+)$/);

    if (scanMatch) {
      const filename = encodeURIComponent(scanMatch[1]);
      apiClient
        .get(`/prescriptions/scans/${filename}`, { responseType: 'blob' })
        .then((blob: any) => {
          if (!active) return;
          if (blob instanceof Blob) {
            objectUrl = URL.createObjectURL(blob);
            setResolvedSrc(objectUrl);
          }
        })
        .catch(() => {
          if (active) setResolvedSrc('');
        });
    } else {
      setResolvedSrc(src);
    }

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  if (!resolvedSrc) {
    return <div className={className} aria-label={alt} />;
  }

  return <img src={resolvedSrc} alt={alt} className={className} />;
};

export const PrescriptionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { setCustomer, setPrescription } = useCartStore();

  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isIntakeModalOpen, setIsIntakeModalOpen] = useState(false);
  const [selectedRx, setSelectedRx] = useState<any>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Customer Mode: 'REGISTERED' | 'WALK_IN'
  const [customerMode, setCustomerMode] = useState<'REGISTERED' | 'WALK_IN'>('REGISTERED');

  // Registered Customer State
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');

  // Walk-in / Unregistered Customer State
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInAge, setWalkInAge] = useState('');
  const [walkInGender, setWalkInGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');

  // Doctor & Prescription State
  const [doctorName, setDoctorName] = useState('');
  const [doctorSlmcNo, setDoctorSlmcNo] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState(formatLocalDate(new Date()));
  const [totalRefills, setTotalRefills] = useState('1');
  const [clinicalNotes, setClinicalNotes] = useState('');

  // Prescribed items list
  const [prescribedItems, setPrescribedItems] = useState<PrescribedItem[]>([
    { id: '1', medicineName: '', dosage: '', frequency: 'Twice daily (bd)', duration: '5 days', quantity: 10, instructions: 'After meals (pc)' }
  ]);

  // Scanner State
  const [scannerMode, setScannerMode] = useState<'FILE' | 'CAMERA'>('FILE');
  const [scanImageUrl, setScanImageUrl] = useState('');
  const [scanPreviewLocal, setScanPreviewLocal] = useState('');
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Form submission loading
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load Prescriptions
  const { data: rawPrescriptions = [], isLoading, refetch } = useQuery({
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

  const prescriptions: any[] = Array.isArray(rawPrescriptions)
    ? rawPrescriptions
    : Array.isArray((rawPrescriptions as any)?.items)
    ? (rawPrescriptions as any).items
    : [];

  // Load Customers for selection
  const { data: rawCustomers = [] } = useQuery({
    queryKey: ['customers-for-rx'],
    queryFn: async () => (await apiClient.get('/customers')) || []
  });

  const customers: any[] = Array.isArray(rawCustomers)
    ? rawCustomers
    : Array.isArray((rawCustomers as any)?.customers)
    ? (rawCustomers as any).customers
    : [];

  // Load Medicines catalog for autocomplete suggestions (backend returns { items: [...], pagination })
  const { data: rawMedicines } = useQuery({
    queryKey: ['medicines-catalog-suggestions'],
    queryFn: async () => (await apiClient.get('/medicines?limit=100')) || []
  });

  const medicinesCatalog: any[] = Array.isArray(rawMedicines)
    ? rawMedicines
    : Array.isArray((rawMedicines as any)?.items)
    ? (rawMedicines as any).items
    : [];

  // Camera Management
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch (err: any) {
      setCameraError(err.message || 'Unable to access camera device');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const captureCameraSnapshot = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    stopCamera();
    await uploadScannedImage(dataUrl, 'camera-scan.jpg');
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      await uploadScannedImage(dataUrl, file.name);
    };
    reader.readAsDataURL(file);
  };

  const uploadScannedImage = async (dataUrl: string, filename: string) => {
    setScanPreviewLocal(dataUrl);
    setIsUploadingScan(true);
    try {
      const res: any = await apiClient.post('/prescriptions/upload-scan', {
        imageBase64: dataUrl,
        filename
      });
      if (res?.url) {
        setScanImageUrl(res.url);
        toast.success('Prescription scan saved successfully');
      } else {
        setScanImageUrl('');
        toast.warning('Prescription scan uploaded but no URL returned. Using preview only.');
      }
    } catch (err: any) {
      setScanImageUrl('');
      toast.warning('Scan upload failed. Local preview displayed, but scan image URL will not be saved.');
    } finally {
      setIsUploadingScan(false);
    }
  };

  const clearScan = () => {
    setScanImageUrl('');
    setScanPreviewLocal('');
    stopCamera();
  };

  // Medicine Rows Management
  const addMedicineRow = () => {
    setPrescribedItems((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        medicineName: '',
        dosage: '',
        frequency: 'Twice daily (bd)',
        duration: '5 days',
        quantity: 10,
        instructions: 'After meals (pc)'
      }
    ]);
  };

  const removeMedicineRow = (id: string) => {
    if (prescribedItems.length <= 1) {
      setPrescribedItems([
        { id: String(Date.now()), medicineName: '', dosage: '', frequency: 'Twice daily (bd)', duration: '5 days', quantity: 10, instructions: '' }
      ]);
      return;
    }
    setPrescribedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateMedicineRow = (id: string, field: keyof PrescribedItem, value: any) => {
    setPrescribedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // Reset Modal Form
  const resetForm = () => {
    setCustomerMode('REGISTERED');
    setSelectedPatientId('');
    setCustomerFilter('');
    setWalkInName('');
    setWalkInPhone('');
    setWalkInAge('');
    setWalkInGender('MALE');
    setDoctorName('');
    setDoctorSlmcNo('');
    setPrescriptionDate(formatLocalDate(new Date()));
    setTotalRefills('1');
    setClinicalNotes('');
    setScanImageUrl('');
    setScanPreviewLocal('');
    stopCamera();
    setPrescribedItems([
      { id: '1', medicineName: '', dosage: '', frequency: 'Twice daily (bd)', duration: '5 days', quantity: 10, instructions: 'After meals (pc)' }
    ]);
  };

  const handleOpenIntakeModal = () => {
    resetForm();
    setIsIntakeModalOpen(true);
  };

  const handleCloseIntakeModal = () => {
    stopCamera();
    setIsIntakeModalOpen(false);
  };

  // Submit Prescription (Optionally push to POS immediately)
  const handleSubmitPrescription = async (e: React.FormEvent, pushToPosImmediately = false) => {
    e.preventDefault();

    if (customerMode === 'REGISTERED' && !selectedPatientId) {
      toast.warning('Please select an existing customer/patient');
      return;
    }

    if (customerMode === 'WALK_IN' && !walkInName.trim()) {
      toast.warning('Please enter the customer / patient name');
      return;
    }

    if (!doctorName.trim()) {
      toast.warning('Doctor Name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        doctorName: doctorName.trim(),
        doctorSlmcNo: doctorSlmcNo.trim() || undefined,
        prescriptionDate,
        totalRefills: parseInt(totalRefills) || 1,
        imageAttachmentUrl: scanImageUrl || scanPreviewLocal || undefined,
        clinicalNotes: clinicalNotes.trim() || undefined,
        prescribedItems: prescribedItems
          .filter((i) => i.medicineName.trim().length > 0)
          .map((i) => ({
            medicineName: i.medicineName.trim(),
            dosage: i.dosage.trim() || undefined,
            frequency: i.frequency.trim() || undefined,
            duration: i.duration.trim() || undefined,
            quantity: i.quantity ? Number(i.quantity) : undefined,
            instructions: i.instructions.trim() || undefined
          }))
      };

      if (customerMode === 'REGISTERED') {
        payload.patientId = selectedPatientId;
      } else {
        payload.customerName = walkInName.trim();
        payload.customerPhone = walkInPhone.trim() || undefined;
        payload.patientAge = walkInAge ? parseInt(walkInAge) : undefined;
        payload.patientGender = walkInGender;
      }

      const createdRx: any = await apiClient.post('/prescriptions', payload);

      toast.success(`Prescription ${createdRx.prescriptionCode || ''} saved successfully!`);
      handleCloseIntakeModal();
      refetch();

      if (pushToPosImmediately) {
        const custId = createdRx.patient?.customerId ? String(createdRx.patient.customerId) : null;
        const custName = createdRx.patient?.fullName || createdRx.patient?.customer?.name || walkInName || 'Rx Customer';
        const custPhone = createdRx.patient?.customer?.phone || walkInPhone || null;
        const custCode = createdRx.patient?.customer?.customerCode || null;
        const hasWa = Boolean(createdRx.patient?.customer?.whatsappConsent || createdRx.patient?.customer?.hasWhatsapp);

        setCustomer(custId, custName, custPhone, custCode, hasWa);
        setPrescription(String(createdRx.id));
        toast.info(`Prescription ${createdRx.prescriptionCode} loaded into POS terminal`);
        navigate('/pos');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to save prescription');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePushToPos = (rx: any) => {
    const custId = rx.patient?.customerId ? String(rx.patient.customerId) : null;
    const custName = rx.patient?.fullName || rx.patient?.customer?.name || 'Rx Patient';
    const custPhone = rx.patient?.customer?.phone || null;
    const custCode = rx.patient?.customer?.customerCode || null;
    const hasWa = Boolean(rx.patient?.customer?.whatsappConsent || rx.patient?.customer?.hasWhatsapp);

    setCustomer(custId, custName, custPhone, custCode, hasWa);
    setPrescription(String(rx.id));
    toast.info(`Prescription ${rx.prescriptionCode} active for dispensing at POS`);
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

  const getScanImageUrl = (url?: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    const backendBase = (ENV.BACKEND_URL || 'http://localhost:5000').replace(/\/$/, '');
    return `${backendBase}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  const handlePrintSlip = (rx: any) => {
    const printWindow = window.open('', '_blank', 'width=800,height=900');
    if (!printWindow) {
      toast.warning('Pop-up blocked. Please allow pop-ups to print the prescription token.');
      return;
    }

    const patientName = escapeHtml(rx.patient?.fullName || rx.patient?.customer?.name || 'Walk-in Patient');
    const customerPhone = escapeHtml(rx.patient?.customer?.phone || 'N/A');
    const customerCode = escapeHtml(rx.patient?.customer?.customerCode || 'N/A');
    const rxDate = escapeHtml(formatDate(rx.prescriptionDate));
    const doctor = escapeHtml(rx.doctorName);
    const slmc = escapeHtml(rx.doctorSlmcNo || 'N/A');
    const rxCode = escapeHtml(rx.prescriptionCode);
    const rxStatus = escapeHtml(rx.status);
    const dispensedRefills = escapeHtml(rx.dispensedRefills);
    const totalRefills = escapeHtml(rx.totalRefills);
    const clinicalNotes = escapeHtml(rx.clinicalNotes || 'No specific items recorded.');
    const pharmacyName = escapeHtml(useSettingsStore.getState().settings.PHARMACY_NAME || ENV.PHARMACY_NAME || `${ENV.APP_NAME} Pharmacy`);

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Prescription Token - ${rxCode}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; padding: 24px; color: #1e293b; }
            .header { text-align: center; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 16px; }
            .store-name { font-size: 20px; font-weight: bold; color: #0f172a; }
            .tagline { font-size: 12px; color: #64748b; margin-top: 2px; }
            .token-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 16px; text-align: center; }
            .token-num { font-size: 22px; font-weight: bold; color: #059669; font-family: monospace; }
            .grid { display: flex; justify-content: space-between; font-size: 13px; line-height: 1.6; margin-bottom: 16px; }
            .section-title { font-size: 13px; font-weight: bold; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 8px; text-transform: uppercase; color: #475569; }
            .notes { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; font-family: monospace; font-size: 12px; white-space: pre-wrap; margin-bottom: 20px; }
            .footer { border-top: 1px dashed #cbd5e1; padding-top: 12px; text-align: center; font-size: 11px; color: #94a3b8; }
            @media print {
              body { padding: 0; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="store-name">${pharmacyName}</div>
            <div class="tagline">Official Doctor Prescription Intake Slip</div>
          </div>

          <div class="token-box">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Prescription Reference Code</div>
            <div class="token-num">${rxCode}</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 4px;">Status: <strong>${rxStatus}</strong> • Refills: ${dispensedRefills} / ${totalRefills}</div>
          </div>

          <div class="grid">
            <div>
              <div class="section-title">Patient Details</div>
              <div><strong>Name:</strong> ${patientName}</div>
              <div><strong>Contact:</strong> ${customerPhone}</div>
              <div><strong>Customer ID:</strong> ${customerCode}</div>
            </div>
            <div style="text-align: right;">
              <div class="section-title">Doctor Details</div>
              <div><strong>Doctor:</strong> ${doctor}</div>
              <div><strong>SLMC Reg #:</strong> ${slmc}</div>
              <div><strong>Rx Date:</strong> ${rxDate}</div>
            </div>
          </div>

          <div class="section-title">Prescribed Items & Clinical Directions</div>
          <div class="notes">${clinicalNotes}</div>

          <div style="margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px;">
            <div>
              <div>_____________________________</div>
              <div>Pharmacist Verification Signature</div>
            </div>
            <div style="text-align: right;">
              <div>Date Printed: ${new Date().toLocaleDateString()}</div>
              <div>Dispensing Counter Token</div>
            </div>
          </div>

          <div class="footer" style="margin-top: 30px;">
            Please present this token at the pharmacy dispensing counter. Thank you!
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const pendingCount = prescriptions.filter((p: any) => p.status === 'PENDING_REVIEW').length;
  const verifiedCount = prescriptions.filter((p: any) => p.status === 'VERIFIED').length;
  const dispensedCount = prescriptions.filter((p: any) => p.status === 'DISPENSED').length;

  const filteredCustomers = customers.filter((c: any) => {
    if (!customerFilter.trim()) return true;
    const term = customerFilter.toLowerCase();
    return (
      c.name?.toLowerCase().includes(term) ||
      c.phone?.toLowerCase().includes(term) ||
      c.customerCode?.toLowerCase().includes(term)
    );
  });

  const selectedCustomerObj = customers.find((c: any) => {
    return c.patients?.some((p: any) => String(p.id) === selectedPatientId) || String(c.id) === selectedPatientId;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Prescriptions (Prescription Scanner)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Scan doctor prescriptions via scanner/printer or camera, link registered or walk-in customers, and dispatch to POS
              </p>
            </div>
          </div>
        </div>

        <Button onClick={handleOpenIntakeModal} className="gap-2 self-start sm:self-auto shadow-lg shadow-emerald-500/20">
          <Plus className="w-4 h-4" />
          <span>New Prescription / Scan Prescription</span>
        </Button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold uppercase">Pending Review</p>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-center gap-2 mt-2">
            <p className="text-2xl font-bold text-amber-500">{pendingCount}</p>
            <span className="text-xs text-slate-400">Needs pharmacist review</span>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold uppercase">Verified & Approved</p>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-center gap-2 mt-2">
            <p className="text-2xl font-bold text-emerald-600">{verifiedCount}</p>
            <span className="text-xs text-slate-400">Ready to dispense at POS</span>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold uppercase">Fully Dispensed</p>
            <ShoppingCart className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex items-center gap-2 mt-2">
            <p className="text-2xl font-bold text-blue-600">{dispensedCount}</p>
            <span className="text-xs text-slate-400">Completed at checkout</span>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold uppercase">Total Recorded</p>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">{prescriptions.length}</p>
        </div>
      </div>

      {/* Tabs and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
          {[
            { key: 'ALL', label: 'All Prescriptions' },
            { key: 'PENDING_REVIEW', label: 'Pending Review' },
            { key: 'VERIFIED', label: 'Verified / Ready' },
            { key: 'DISPENSED', label: 'Dispensed' },
            { key: 'PARTIALLY_DISPENSED', label: 'Partially Dispensed' }
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search Rx #, doctor, customer, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Prescriptions List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Rx Code</th>
                <th className="px-5 py-3.5">Scan Image</th>
                <th className="px-5 py-3.5">Customer / Patient</th>
                <th className="px-5 py-3.5">Doctor & SLMC</th>
                <th className="px-5 py-3.5">Prescription Date</th>
                <th className="px-5 py-3.5 text-center">Refills</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                    Loading prescriptions...
                  </td>
                </tr>
              ) : prescriptions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No prescriptions found. Click <strong>"New Prescription / Scan Prescription"</strong> to record one.
                  </td>
                </tr>
              ) : (
                prescriptions.map((rx: any) => {
                  const customerName = rx.patient?.fullName || rx.patient?.customer?.name || 'Walk-in Customer';
                  const customerPhone = rx.patient?.customer?.phone || 'No Phone';
                  const customerCode = rx.patient?.customer?.customerCode;
                  const isRegistered = !!rx.patient?.customerId && customerCode;

                  return (
                    <tr key={rx.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-4 font-mono font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-1.5">
                          <span>{rx.prescriptionCode}</span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {rx.imageAttachmentUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImageUrl(getScanImageUrl(rx.imageAttachmentUrl))}
                            className="group relative w-12 h-12 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:ring-2 hover:ring-emerald-500 transition-all"
                            title="Click to view scan"
                          >
                            <AuthorizedScanImg
                              src={getScanImageUrl(rx.imageAttachmentUrl)}
                              alt="Scan"
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Eye className="w-3.5 h-3.5 text-white" />
                            </div>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No scan</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white">{customerName}</span>
                          {isRegistered ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 font-semibold" title={`Code: ${customerCode}`}>
                              Registered
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 font-semibold">
                              Walk-in
                            </span>
                          )}
                        </div>
                        <div className="text-slate-400 text-xs flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          <span>{customerPhone}</span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{rx.doctorName}</span>
                        </div>
                        <div className="text-slate-400 text-xs font-mono ml-4.5">
                          {rx.doctorSlmcNo ? rx.doctorSlmcNo : 'SLMC not recorded'}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600 dark:text-slate-400">
                        {formatDate(rx.prescriptionDate)}
                      </td>

                      <td className="px-5 py-4 text-center font-mono">
                        <span className="font-bold text-slate-900 dark:text-white">{rx.dispensedRefills}</span>
                        <span className="text-slate-400"> / {rx.totalRefills}</span>
                      </td>

                      <td className="px-5 py-4 text-center">
                        {rx.status === 'VERIFIED' ? (
                          <Badge variant="success">Verified</Badge>
                        ) : rx.status === 'PENDING_REVIEW' ? (
                          <Badge variant="warning">Pending Review</Badge>
                        ) : rx.status === 'DISPENSED' ? (
                          <Badge variant="neutral">Dispensed</Badge>
                        ) : rx.status === 'PARTIALLY_DISPENSED' ? (
                          <Badge variant="info">Partially Dispensed</Badge>
                        ) : (
                          <Badge variant="neutral">{rx.status}</Badge>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right space-x-1.5 whitespace-nowrap">
                        <Button variant="secondary" size="sm" onClick={() => setSelectedRx(rx)} title="View prescription details">
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          Details
                        </Button>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handlePrintSlip(rx)}
                          title="Print counter slip"
                        >
                          <Printer className="w-3.5 h-3.5 mr-1" />
                          Print
                        </Button>

                        {rx.status === 'PENDING_REVIEW' && (
                          <Button variant="primary" size="sm" onClick={() => handleVerify(rx.id)} title="Approve as pharmacist">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            Verify
                          </Button>
                        )}

                        {(rx.status === 'VERIFIED' || rx.status === 'PENDING_REVIEW') && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="text-emerald-700 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-400"
                            onClick={() => handlePushToPos(rx)}
                            title="Load customer and prescription directly into POS cart"
                          >
                            <ShoppingCart className="w-3.5 h-3.5 mr-1" />
                            Push to POS
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================== */}
      {/* COMPREHENSIVE PRESCRIPTION INTAKE & SCANNER MODAL */}
      {/* ============================================================== */}
      <Modal
        isOpen={isIntakeModalOpen}
        onClose={handleCloseIntakeModal}
        title="Doctor Prescription Intake & Scanner"
        maxWidth="4xl"
      >
        <form onSubmit={(e) => handleSubmitPrescription(e, false)} className="space-y-6">
          {/* SECTION 1: CUSTOMER SELECTION (REGISTERED VS WALK-IN) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-4 h-4 text-emerald-600" />
                1. Customer / Patient Details
              </span>

              {/* Mode Switcher */}
              <div className="flex items-center bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setCustomerMode('REGISTERED')}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                    customerMode === 'REGISTERED'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Registered Customer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode('WALK_IN')}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                    customerMode === 'WALK_IN'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>New / Walk-in Customer (Unregistered)</span>
                </button>
              </div>
            </div>

            {customerMode === 'REGISTERED' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Filter Customers by Name / Phone / Code
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search customer list..."
                        value={customerFilter}
                        onChange={(e) => setCustomerFilter(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Choose Customer / Patient *
                    </label>
                    <select
                      required
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">-- Choose Registered Customer --</option>
                      {filteredCustomers.flatMap((c: any) =>
                        c.patients && c.patients.length > 0
                          ? c.patients.map((p: any) => (
                              <option key={`${c.id}-${p.id}`} value={p.id}>
                                {p.fullName} (Acct: {c.name}) • {c.phone} {c.customerCode ? `[${c.customerCode}]` : ''}
                              </option>
                            ))
                          : [
                              <option key={c.id} value={c.id}>
                                {c.name} • {c.phone} {c.customerCode ? `[${c.customerCode}]` : ''}
                              </option>
                            ]
                      )}
                    </select>
                  </div>
                </div>

                {selectedCustomerObj && (
                  <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/40 text-xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-emerald-900 dark:text-emerald-300">
                        {selectedCustomerObj.name}
                      </span>{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-mono">
                        ({selectedCustomerObj.phone})
                      </span>
                      {selectedCustomerObj.customerCode && (
                        <span className="ml-2 font-mono text-[11px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.5 rounded">
                          {selectedCustomerObj.customerCode}
                        </span>
                      )}
                    </div>
                    {selectedCustomerObj.patients?.[0]?.knownAllergies && (
                      <div className="text-amber-700 dark:text-amber-400 font-semibold text-[11px]">
                        ⚠️ Known Allergies: {selectedCustomerObj.patients[0].knownAllergies}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Customer / Patient Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sunil Perera"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mobile / Phone Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 0771234567"
                      value={walkInPhone}
                      onChange={(e) => setWalkInPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Patient Age (Optional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="125"
                      placeholder="e.g. 38"
                      value={walkInAge}
                      onChange={(e) => setWalkInAge(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span>ℹ️ System will auto-create this customer and link their medical profile automatically.</span>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="walkInGender"
                        checked={walkInGender === 'MALE'}
                        onChange={() => setWalkInGender('MALE')}
                      />
                      <span>Male</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="walkInGender"
                        checked={walkInGender === 'FEMALE'}
                        onChange={() => setWalkInGender('FEMALE')}
                      />
                      <span>Female</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="walkInGender"
                        checked={walkInGender === 'OTHER'}
                        onChange={() => setWalkInGender('OTHER')}
                      />
                      <span>Other</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: PRESCRIPTION SCANNER (PRINTER/SCANNER UPLOAD & CAMERA) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-emerald-600" />
                2. Scan Prescription (Printer / Scanner / Camera)
              </span>

              {/* Scanner mode selector */}
              <div className="flex items-center bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setScannerMode('FILE');
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                    scannerMode === 'FILE'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Upload Scanner File</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScannerMode('CAMERA');
                    startCamera();
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                    scannerMode === 'CAMERA'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Live Camera Scanner</span>
                </button>
              </div>
            </div>

            {/* Scanned Image Preview if Available */}
            {(scanPreviewLocal || scanImageUrl) ? (
              <div className="relative bg-white dark:bg-slate-900 p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-32 h-32 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 flex-shrink-0">
                  <AuthorizedScanImg
                    src={scanPreviewLocal || getScanImageUrl(scanImageUrl)}
                    alt="Prescription Scan"
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewImageUrl(scanPreviewLocal || getScanImageUrl(scanImageUrl))}
                    className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                    title="Zoom scan"
                  >
                    <Maximize2 className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Prescription Scanned & Attached
                    </span>
                    {isUploadingScan && <span className="text-slate-400 animate-pulse">Saving to cloud...</span>}
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">
                    The paper prescription has been captured successfully. You can zoom to read handwritten items while entering details below.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setPreviewImageUrl(scanPreviewLocal || getScanImageUrl(scanImageUrl))}
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      View Full Size
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                      onClick={clearScan}
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      Remove / Rescan
                    </Button>
                  </div>
                </div>
              </div>
            ) : scannerMode === 'FILE' ? (
              /* Scanner File Upload Box */
              <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 rounded-xl p-6 text-center bg-white dark:bg-slate-900 transition-colors">
                <input
                  type="file"
                  id="prescription-file-input"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label
                  htmlFor="prescription-file-input"
                  className="cursor-pointer flex flex-col items-center justify-center gap-2"
                >
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-2xl">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Click to select scanned document from All-in-One Printer/Scanner or Device
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Supports high-resolution JPG, PNG, WEBP, or PDF scans
                  </p>
                </label>
              </div>
            ) : (
              /* Live Camera Scanner Box */
              <div className="bg-black/90 rounded-xl overflow-hidden p-3 text-center space-y-3">
                {cameraError ? (
                  <div className="py-8 text-amber-400 text-xs space-y-2">
                    <AlertCircle className="w-6 h-6 mx-auto" />
                    <p>{cameraError}</p>
                    <Button variant="secondary" size="sm" onClick={startCamera}>
                      Retry Camera
                    </Button>
                  </div>
                ) : (
                  <div className="relative mx-auto max-w-lg rounded-lg overflow-hidden border border-slate-700 bg-black">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-64 object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-3">
                      <Button
                        type="button"
                        variant="primary"
                        onClick={captureCameraSnapshot}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg"
                      >
                        <Camera className="w-4 h-4 mr-1.5" />
                        Capture Scan Snapshot
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={stopCamera}
                        className="bg-slate-800/80 text-white hover:bg-slate-700"
                      >
                        Cancel Camera
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SECTION 3: DOCTOR & CLINICAL DETAILS */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
            <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5 mb-3">
              <Stethoscope className="w-4 h-4 text-emerald-600" />
              3. Doctor & Clinical Details
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Doctor Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. K. Wickramasinghe"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Doctor SLMC Reg #
                </label>
                <input
                  type="text"
                  placeholder="e.g. SLMC 14920"
                  value={doctorSlmcNo}
                  onChange={(e) => setDoctorSlmcNo(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Prescription Date *
                </label>
                <input
                  type="date"
                  required
                  value={prescriptionDate}
                  onChange={(e) => setPrescriptionDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="mt-3 flex items-center gap-4">
              <div className="w-40">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Total Allowed Refills
                </label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={totalRefills}
                  onChange={(e) => setTotalRefills(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-5">
                Set total number of times this prescription can be dispensed (Default: 1 for single fill).
              </p>
            </div>
          </div>

          {/* SECTION 4: PRESCRIBED MEDICINES SCHEDULE (PRESCRIPTION ITEMS) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-emerald-600" />
                4. Prescribed Medicines & Dosage Schedule
              </span>
              <Button type="button" variant="secondary" size="sm" onClick={addMedicineRow} className="gap-1">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Medicine Row</span>
              </Button>
            </div>

            <div className="space-y-2">
              {prescribedItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase">
                      Medicine / Drug Name #{idx + 1}
                    </label>
                    <input
                      type="text"
                      list="medicines-suggestions-list"
                      placeholder="e.g. Paracetamol 500mg"
                      value={item.medicineName}
                      onChange={(e) => updateMedicineRow(item.id, 'medicineName', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase">
                      Dosage
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 500mg / 1 tab"
                      value={item.dosage}
                      onChange={(e) => updateMedicineRow(item.id, 'dosage', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase">
                      Frequency
                    </label>
                    <select
                      value={item.frequency}
                      onChange={(e) => updateMedicineRow(item.id, 'frequency', e.target.value)}
                      className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                    >
                      <option value="Once daily (od)">Once daily (od)</option>
                      <option value="Twice daily (bd)">Twice daily (bd)</option>
                      <option value="Three times daily (tds)">Three times (tds)</option>
                      <option value="Four times daily (qds)">Four times (qds)</option>
                      <option value="At night (nocte)">Night (nocte)</option>
                      <option value="As needed (prn)">As needed (prn)</option>
                      <option value="Immediately (stat)">Immediate (stat)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-1">
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase">
                      Days
                    </label>
                    <input
                      type="text"
                      placeholder="5d / 1m"
                      value={item.duration}
                      onChange={(e) => updateMedicineRow(item.id, 'duration', e.target.value)}
                      className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="10"
                      value={item.quantity}
                      onChange={(e) => updateMedicineRow(item.id, 'quantity', e.target.value ? parseInt(e.target.value) : '')}
                      className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-center gap-1">
                    <div className="flex-1">
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase">
                        Instructions
                      </label>
                      <input
                        type="text"
                        placeholder="pc / ac"
                        value={item.instructions}
                        onChange={(e) => updateMedicineRow(item.id, 'instructions', e.target.value)}
                        className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeMedicineRow(item.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 mt-3"
                      title="Remove row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Suggestions datalist */}
            <datalist id="medicines-suggestions-list">
              {Array.isArray(medicinesCatalog) &&
                medicinesCatalog.map((m: any) => (
                  <option key={m.id} value={m.brandName || m.name}>
                    {m.generic?.name || m.genericName ? `(${m.generic?.name || m.genericName})` : ''}
                  </option>
                ))}
            </datalist>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Additional Clinical Notes / Pharmacist Directions
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Advised patient on drug-food interactions. Check fasting blood sugar in 2 weeks."
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* MODAL FOOTER ACTIONS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" type="button" onClick={handleCloseIntakeModal}>
              Cancel
            </Button>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="primary"
                type="submit"
                disabled={isSubmitting}
                className="flex-1 sm:flex-initial"
              >
                {isSubmitting ? 'Saving...' : 'Save Prescription'}
              </Button>

              <Button
                variant="secondary"
                type="button"
                disabled={isSubmitting}
                className="text-emerald-700 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-400 flex-1 sm:flex-initial"
                onClick={(e) => handleSubmitPrescription(e, true)}
                title="Save prescription and immediately push to POS counter for checkout"
              >
                <ShoppingCart className="w-4 h-4 mr-1.5" />
                <span>Save & Push to POS</span>
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ============================================================== */}
      {/* FULL-SIZE PRESCRIPTION SCAN VIEWER MODAL */}
      {/* ============================================================== */}
      {previewImageUrl && (
        <Modal
          isOpen={!!previewImageUrl}
          onClose={() => setPreviewImageUrl(null)}
          title="Prescription Document High-Res Scan"
          maxWidth="4xl"
        >
          <div className="space-y-4">
            <div className="max-h-[75vh] overflow-auto rounded-xl bg-slate-950 p-2 flex items-center justify-center">
              <AuthorizedScanImg
                src={previewImageUrl}
                alt="Prescription Scan Full Preview"
                className="max-w-full h-auto object-contain rounded-lg"
              />
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400">Pinch or scroll to inspect handwriting and physician seal</span>
              <Button variant="secondary" onClick={() => setPreviewImageUrl(null)}>
                Close Viewer
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ============================================================== */}
      {/* PRESCRIPTION DETAILS & VERIFICATION MODAL */}
      {/* ============================================================== */}
      {selectedRx && (
        <Modal
          isOpen={!!selectedRx}
          onClose={() => setSelectedRx(null)}
          title={`Prescription: ${selectedRx.prescriptionCode}`}
          maxWidth="3xl"
        >
          <div className="space-y-5 text-xs">
            {/* Patient & Doctor Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <p className="text-slate-400 font-semibold uppercase text-[10px]">Customer / Patient</p>
                <p className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {selectedRx.patient?.fullName || selectedRx.patient?.customer?.name || 'Walk-in Patient'}
                </p>
                <div className="text-slate-500 mt-1 flex items-center gap-2">
                  <span>Phone: {selectedRx.patient?.customer?.phone || 'N/A'}</span>
                  {selectedRx.patient?.customer?.customerCode && (
                    <span className="font-mono bg-slate-200 dark:bg-slate-700 px-1 rounded text-[10px]">
                      {selectedRx.patient.customer.customerCode}
                    </span>
                  )}
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-slate-400 font-semibold uppercase text-[10px]">Prescribing Physician</p>
                <p className="font-bold text-sm text-slate-900 dark:text-white mt-0.5 flex items-center sm:justify-end gap-1">
                  <Stethoscope className="w-4 h-4 text-emerald-600" />
                  <span>{selectedRx.doctorName}</span>
                </p>
                <p className="text-slate-500 font-mono text-xs mt-1">
                  SLMC: {selectedRx.doctorSlmcNo || 'Not specified'}
                </p>
                <p className="text-slate-400 text-[11px] mt-0.5">
                  Date: {formatDate(selectedRx.prescriptionDate)}
                </p>
              </div>
            </div>

            {/* Scanned Image Preview if present */}
            {selectedRx.imageAttachmentUrl && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50 dark:bg-slate-800/40">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-slate-500 font-bold uppercase text-[10px]">Scanned Prescription Photo</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewImageUrl(getScanImageUrl(selectedRx.imageAttachmentUrl))}
                  >
                    <Maximize2 className="w-3.5 h-3.5 mr-1" />
                    Open Full Size
                  </Button>
                </div>
                <div
                  className="max-h-64 overflow-hidden rounded-lg bg-black/5 flex items-center justify-center cursor-pointer"
                  onClick={() => setPreviewImageUrl(getScanImageUrl(selectedRx.imageAttachmentUrl))}
                >
                  <AuthorizedScanImg
                    src={getScanImageUrl(selectedRx.imageAttachmentUrl)}
                    alt="Prescription"
                    className="max-h-64 object-contain mx-auto"
                  />
                </div>
              </div>
            )}

            {/* Prescribed Items & Clinical Notes */}
            <div>
              <p className="font-bold text-slate-700 dark:text-slate-300 uppercase text-[10px] mb-1.5">
                Prescribed Medicines & Directions
              </p>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl whitespace-pre-wrap font-mono text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 leading-relaxed">
                {selectedRx.clinicalNotes || 'No specific directions recorded.'}
              </div>
            </div>

            {/* Refills Counter */}
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <span className="font-bold text-slate-700 dark:text-slate-300">Dispensing Refills:</span>
                <span className="ml-2 font-mono font-bold text-slate-900 dark:text-white">
                  {selectedRx.dispensedRefills} of {selectedRx.totalRefills} dispensed
                </span>
              </div>
              <div>
                <Badge variant={selectedRx.status === 'VERIFIED' ? 'success' : selectedRx.status === 'PENDING_REVIEW' ? 'warning' : 'neutral'}>
                  {selectedRx.status}
                </Badge>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => handlePrintSlip(selectedRx)}>
                  <Printer className="w-4 h-4 mr-1.5" />
                  Print Token Slip
                </Button>

                {selectedRx.status === 'PENDING_REVIEW' && (
                  <Button variant="primary" onClick={() => handleVerify(selectedRx.id)}>
                    <CheckCircle2 className="w-4 h-4 mr-1.5" />
                    Pharmacist Verify Rx
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <Button
                  variant="primary"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  onClick={() => {
                    handlePushToPos(selectedRx);
                    setSelectedRx(null);
                  }}
                >
                  <ShoppingCart className="w-4 h-4 mr-1.5" />
                  Push to POS
                </Button>
                <Button variant="secondary" onClick={() => setSelectedRx(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
export default PrescriptionsPage;
