import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PosCatalogGrid } from '../components/pos/PosCatalogGrid';
import { PosCartSidebar } from '../components/pos/PosCartSidebar';
import { PosPaymentModal } from '../components/pos/PosPaymentModal';
import { ThermalReceiptPreview } from '../components/pos/ThermalReceiptPreview';
import { PosReprintModal } from '../components/pos/PosReprintModal';
import { PosSalesReturnModal } from '../components/pos/PosSalesReturnModal';
import { PosDailyClosingModal } from '../components/pos/PosDailyClosingModal';
import { OfflineSyncModal } from '../components/pos/OfflineSyncModal';
import { Modal } from '../components/common/Modal';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { apiClient } from '../services/api.client';
import { offlineStorage } from '../services/offline/offlineStorage';
import { useOfflineSync } from '../services/offline/offlineSync.service';
import { useCartStore } from '../stores/useCartStore';
import { useAuthStore } from '../stores/useAuthStore';
import { useCashSessionStore } from '../stores/useCashSessionStore';
import { toast } from '../stores/useToastStore';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { formatLKR } from '../utils/currency';
import { ENV } from '../config/env';
import {
  Printer,
  RotateCcw,
  Lock,
  Pause,
  Play,
  Zap,
  Sparkles,
  Command,
  ShieldCheck,
  CreditCard,
  Wifi,
  WifiOff,
  RefreshCw,
  CloudUpload
} from 'lucide-react';

export const PosTerminalPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [lastInvoice, setLastInvoice] = useState<any>(null);
  const [isOpenFloatModalOpen, setIsOpenFloatModalOpen] = useState(false);
  const [openingFloatInput, setOpeningFloatInput] = useState('5000');

  // New Modals State for Checklist Items
  const [isReprintModalOpen, setIsReprintModalOpen] = useState(false);
  const [isSalesReturnModalOpen, setIsSalesReturnModalOpen] = useState(false);
  const [isDailyClosingModalOpen, setIsDailyClosingModalOpen] = useState(false);
  const [isOfflineSyncModalOpen, setIsOfflineSyncModalOpen] = useState(false);

  // Customer selection modal state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [selectedCustomerAllergies, setSelectedCustomerAllergies] = useState<string>('');
  const [isQuickRegOpen, setIsQuickRegOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickAllergies, setQuickAllergies] = useState('');

  const { items, clearCart, setCustomer, heldCarts, recallCart } = useCartStore();
  const { activeSession, isOpen, setActiveSession } = useCashSessionStore();
  const { isOnline, pendingCount, isSyncing, syncNow } = useOfflineSync();

  // 1. Query for live medicine search with offline IndexedDB fallback & local cache sync
  const { data: medicines = [], isLoading } = useQuery({
    queryKey: ['pos-medicines', searchQuery],
    queryFn: async () => {
      try {
        let fetched: any[] = [];
        if (!searchQuery.trim()) {
          const res: any = await apiClient.get('/medicines?limit=250');
          fetched = res.items || [];
        } else {
          fetched = (await apiClient.get(`/medicines/search/pos?q=${encodeURIComponent(searchQuery)}`)) || [];
        }

        // Cache into IndexedDB for offline use
        if (fetched.length > 0) {
          offlineStorage.saveMedicines(fetched).catch(console.error);
        }
        return fetched;
      } catch (err) {
        console.warn('Backend query failed. Using offline IndexedDB cache...', err);
        return await offlineStorage.searchMedicines(searchQuery);
      }
    }
  });

  // 2. Barcode scanner listener
  useBarcodeScanner({
    onScan: (scannedCode) => {
      setSearchQuery(scannedCode);
    }
  });

  // Query for customers in customer modal
  const { data: customerSearchResults = [] } = useQuery({
    queryKey: ['pos-customer-search', customerSearchQuery],
    queryFn: async () => {
      return (await apiClient.get(`/customers?search=${encodeURIComponent(customerSearchQuery)}`)) || [];
    },
    enabled: isCustomerModalOpen
  });

  const handleSelectCustomer = (c: any) => {
    if (!c) {
      setCustomer(null, 'Walk-in Customer', null, null, false);
      setSelectedCustomerAllergies('');
    } else {
      setCustomer(
        String(c.id),
        c.name,
        c.phone,
        c.customerCode || `CUS-${String(c.id).padStart(4, '0')}`,
        Boolean(c.hasWhatsapp || c.whatsappNumber || c.whatsappConsent)
      );
      const allergy = c.patients?.[0]?.knownAllergies || '';
      setSelectedCustomerAllergies(allergy);
    }
    setIsCustomerModalOpen(false);
  };

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName || !quickPhone) return;
    try {
      const newCust: any = await apiClient.post('/customers', {
        name: quickName,
        phone: quickPhone,
        allergies: quickAllergies || undefined,
        whatsappConsent: true
      });
      setCustomer(
        String(newCust.id),
        newCust.name,
        newCust.phone,
        newCust.customerCode || `CUS-${String(newCust.id).padStart(4, '0')}`,
        true
      );
      setSelectedCustomerAllergies(quickAllergies || '');
      toast.success(`Customer "${newCust.name}" registered`);
      setIsCustomerModalOpen(false);
      setIsQuickRegOpen(false);
      setQuickName('');
      setQuickPhone('');
      setQuickAllergies('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to register customer');
    }
  };

  // 3. POS Keyboard Hotkeys (F1, F2, F3, F4, F8, Escape)
  useKeyboardShortcuts({
    F1: () => {
      const input = document.getElementById('pos-main-search');
      if (input) input.focus();
    },
    F2: () => {
      const input = document.getElementById('pos-main-search');
      if (input) {
        input.focus();
        (input as HTMLInputElement).select();
      }
    },
    F3: () => {
      setIsCustomerModalOpen(true);
    },
    F4: () => {
      if (items.length > 0) {
        useCartStore.getState().holdCurrentCart();
      }
    },
    F8: () => {
      if (items.length > 0) setIsPaymentModalOpen(true);
    },
    Escape: () => {
      if (isPaymentModalOpen) setIsPaymentModalOpen(false);
      else if (isReceiptModalOpen) setIsReceiptModalOpen(false);
      else if (isCustomerModalOpen) setIsCustomerModalOpen(false);
      else if (isReprintModalOpen) setIsReprintModalOpen(false);
      else if (isSalesReturnModalOpen) setIsSalesReturnModalOpen(false);
      else if (isDailyClosingModalOpen) setIsDailyClosingModalOpen(false);
      else if (items.length > 0 && confirm('Clear active cart?')) clearCart();
    }
  });

  // Check if cash drawer session is already open on mount (or use offline session)
  useEffect(() => {
    let isMounted = true;
    const syncActiveSession = async () => {
      try {
        const active: any = await apiClient.get('/cash-sessions/active');
        if (!isMounted) return;
        if (active && active.status === 'OPEN') {
          setActiveSession(active);
          offlineStorage.saveOfflineSession(active).catch(console.error);
          setIsOpenFloatModalOpen(false);
        } else {
          setActiveSession(null);
          setIsOpenFloatModalOpen(true);
        }
      } catch (err) {
        if (!isMounted) return;
        // Offline fallback: check offline session from IndexedDB
        try {
          const offlineSess = await offlineStorage.getOfflineSession();
          if (offlineSess && offlineSess.status === 'OPEN') {
            setActiveSession(offlineSess);
            setIsOpenFloatModalOpen(false);
            return;
          }
        } catch {
          // ignore
        }

        if (!isOpen) {
          setIsOpenFloatModalOpen(true);
        }
      }
    };

    syncActiveSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleOpenFloatSubmit = async () => {
    const floatAmount = parseFloat(openingFloatInput) || 0;
    try {
      const session: any = await apiClient.post('/cash-sessions/open', {
        openingFloat: floatAmount
      });
      setActiveSession(session);
      offlineStorage.saveOfflineSession(session).catch(console.error);
      setIsOpenFloatModalOpen(false);
    } catch (err: any) {
      try {
        const active: any = await apiClient.get('/cash-sessions/active');
        if (active && active.status === 'OPEN') {
          setActiveSession(active);
          offlineStorage.saveOfflineSession(active).catch(console.error);
          setIsOpenFloatModalOpen(false);
          return;
        }
      } catch (syncErr) {
        // Fallback to offline session creation
        console.warn('Network unavailable. Starting offline cash drawer session...');
        const user = useAuthStore.getState().user;
        const offlineSession = {
          id: `offline-sess-${Date.now()}`,
          userId: user?.id || '1',
          openingFloat: floatAmount,
          status: 'OPEN',
          notes: 'Offline Register Session',
          openedAt: new Date().toISOString()
        };
        setActiveSession(offlineSession as any);
        await offlineStorage.saveOfflineSession(offlineSession);
        setIsOpenFloatModalOpen(false);
        toast.info('Offline register float opened');
        return;
      }
      toast.error(err.message || 'Failed to open register float');
    }
  };

  const handleSaleSuccess = (invoice: any) => {
    setIsPaymentModalOpen(false);
    setLastInvoice(invoice);
    setIsReceiptModalOpen(true);
  };

  const matchingAllergyItem = selectedCustomerAllergies
    ? items.find((it) =>
        selectedCustomerAllergies
          .toLowerCase()
          .split(/[,;\s]+/)
          .filter((a) => a.length > 2)
          .some((allergy) =>
            it.medicineName.toLowerCase().includes(allergy) ||
            it.brandName.toLowerCase().includes(allergy)
          )
      )
    : null;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden">
      {/* Top POS Action & Status Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs shrink-0">
        {/* Left: Active Session Status */}
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 rounded-lg text-xs font-bold border border-emerald-300 dark:border-emerald-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Register #01: {activeSession?.status || 'OPEN'}</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px] ml-1">
              (Float: {formatLKR(activeSession?.openingFloat || 5000)})
            </span>
          </span>

          <button
            onClick={() => setIsDailyClosingModalOpen(true)}
            className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg font-bold flex items-center gap-1.5 transition-colors"
            title="Manage register, drops, and daily closing"
          >
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            <span>Daily Cash Closing</span>
          </button>
        </div>

        {/* Center: Network & Offline Sync Status Pill */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsOfflineSyncModalOpen(true)}
            className={`px-3 py-1 text-xs rounded-lg font-bold flex items-center gap-1.5 transition-all shadow-2xs border ${
              !isOnline
                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 animate-pulse'
                : pendingCount > 0
                ? 'bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-700'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
            }`}
            title="Click to view offline billing status and sync queue"
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Offline Mode {pendingCount > 0 ? `(${pendingCount} Queued)` : ''}</span>
              </>
            ) : pendingCount > 0 ? (
              <>
                <RefreshCw className={`w-3.5 h-3.5 text-sky-600 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : `${pendingCount} Offline Bill(s) to Sync`}</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                <span>Online (Live Sync)</span>
              </>
            )}
          </button>
        </div>

        {/* Center / Right: Quick Actions (Reprint, Return, Shortcuts) */}
        <div className="flex items-center gap-2">
          {/* Reprint Invoices Button */}
          <button
            onClick={() => setIsReprintModalOpen(true)}
            className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
            title="Reprint previous sales receipts (Thermal / A4)"
          >
            <Printer className="w-3.5 h-3.5 text-sky-600" />
            <span>Reprint Invoices</span>
          </button>

          {/* Sales Return & Refund Button */}
          <button
            onClick={() => setIsSalesReturnModalOpen(true)}
            className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 text-slate-700 dark:text-slate-300 hover:text-rose-600 rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
            title="Process sales returns & customer refunds"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
            <span>Sales Return & Refund</span>
          </button>

          {/* Hotkey Guide Badges */}
          <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-slate-400 ml-2 pl-2 border-l border-slate-200 dark:border-slate-800">
            <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold text-slate-600 dark:text-slate-300">
              F1 Search
            </span>
            <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold text-slate-600 dark:text-slate-300">
              F3 Patient
            </span>
            <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold text-slate-600 dark:text-slate-300">
              F4 Hold
            </span>
            <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold text-slate-600 dark:text-slate-300">
              F8 Pay
            </span>
          </div>
        </div>
      </div>

      {/* Critical Clinical Allergy Warning Banner */}
      {matchingAllergyItem && (
        <div className="bg-rose-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shadow-lg animate-pulse z-50 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-sm">⚠️</span>
            <span>
              CRITICAL CLINICAL ALLERGY ALERT: Patient has recorded allergy to &quot;{selectedCustomerAllergies}&quot;.
              Dispensing &quot;{matchingAllergyItem.brandName}&quot; ({matchingAllergyItem.medicineName}) may cause severe reaction!
            </span>
          </div>
          <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
            Clinical Warning
          </span>
        </div>
      )}

      {/* Main POS Interface: Catalog Grid (Left) + Cart Sidebar (Right) */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Catalog Grid */}
        <PosCatalogGrid
          medicines={medicines}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isLoading={isLoading}
        />

        {/* Right Cart Sidebar */}
        <PosCartSidebar
          onOpenPayment={() => setIsPaymentModalOpen(true)}
          onOpenCustomerSelect={() => setIsCustomerModalOpen(true)}
        />
      </div>

      {/* 1. Customer Selection & Quick Registration Modal (F3) */}
      {isCustomerModalOpen && (
        <Modal
          isOpen={isCustomerModalOpen}
          onClose={() => setIsCustomerModalOpen(false)}
          title="Customer & Chronic Patient Selection (F3)"
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            {!isQuickRegOpen ? (
              <>
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => handleSelectCustomer(null)}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg font-semibold hover:bg-slate-200"
                  >
                    Set as Walk-in Customer
                  </button>
                  <Button size="sm" onClick={() => setIsQuickRegOpen(true)}>
                    + Quick Register New Patient
                  </Button>
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">Search Customer by Name or Mobile (07XXXXXXXX)</label>
                  <input
                    type="text"
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    placeholder="Type name or phone number..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                  />
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {customerSearchResults.length === 0 ? (
                    <p className="text-slate-400 text-center py-4">
                      {customerSearchQuery ? 'No matching customer found.' : 'Type to search registered customers...'}
                    </p>
                  ) : (
                    customerSearchResults.map((c: any) => (
                      <div
                        key={c.id}
                        onClick={() => handleSelectCustomer(c)}
                        className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border hover:border-emerald-500 cursor-pointer transition-all flex items-center justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                              {c.customerCode || `CUS-${String(c.id).padStart(4, '0')}`}
                            </span>
                            <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                          </div>
                          <p className="text-slate-500 font-mono text-[11px] mt-0.5">{c.phone}</p>
                          {c.patients?.[0]?.knownAllergies && (
                            <p className="text-[10px] text-rose-500 font-semibold mt-0.5">
                              ⚠️ Allergies: {c.patients[0].knownAllergies}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded">
                            Select &rarr;
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <form onSubmit={handleQuickRegister} className="space-y-3">
                <h4 className="font-bold text-slate-800 dark:text-slate-200">Quick Patient Registration</h4>
                <Input
                  label="Full Name *"
                  required
                  placeholder="e.g. Priyantha Perera"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  autoFocus
                />
                <Input
                  label="Mobile Phone Number *"
                  required
                  placeholder="0771234567"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                />
                <Input
                  label="Documented Clinical Allergies (e.g. Penicillin, Aspirin)"
                  placeholder="Leave blank if none known"
                  value={quickAllergies}
                  onChange={(e) => setQuickAllergies(e.target.value)}
                />
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" type="button" onClick={() => setIsQuickRegOpen(false)}>
                    Back to Search
                  </Button>
                  <Button type="submit">Register & Attach</Button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}

      {/* 2. Payment Tender Modal (F8) */}
      <PosPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSuccess={handleSaleSuccess}
      />

      {/* 3. Invoice & Receipt Preview (Thermal 80mm/58mm & A4) */}
      <ThermalReceiptPreview
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        invoice={lastInvoice}
      />

      {/* 4. Reprint Previous Invoices Modal */}
      <PosReprintModal
        isOpen={isReprintModalOpen}
        onClose={() => setIsReprintModalOpen(false)}
        onSelectInvoiceToPrint={(inv) => {
          setIsReprintModalOpen(false);
          setLastInvoice(inv);
          setIsReceiptModalOpen(true);
        }}
      />

      {/* 5. Sales Return & Refund Modal */}
      <PosSalesReturnModal
        isOpen={isSalesReturnModalOpen}
        onClose={() => setIsSalesReturnModalOpen(false)}
        onReturnComplete={() => {
          // Can refresh catalog or movements
        }}
      />

      {/* 6. Daily Cash Closing & Till Modal */}
      <PosDailyClosingModal
        isOpen={isDailyClosingModalOpen}
        onClose={() => setIsDailyClosingModalOpen(false)}
        onSessionClosed={() => {
          setIsOpenFloatModalOpen(true);
        }}
      />

      {/* 7. Forced Open Cash Register Float Modal */}
      <Modal
        isOpen={isOpenFloatModalOpen}
        onClose={() => {}}
        title="Open Daily Cash Register Float"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            You must register your starting cash drawer float in {ENV.CURRENCY_NAME} before processing counter sales.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Starting Cash Float ({ENV.DEFAULT_CURRENCY})
            </label>
            <input
              type="number"
              step="any"
              value={openingFloatInput}
              onChange={(e) => setOpeningFloatInput(e.target.value)}
              className="w-full px-4 py-2.5 text-lg font-bold bg-white dark:bg-slate-900 border rounded-xl font-mono text-center"
              autoFocus
            />
          </div>
          <Button onClick={handleOpenFloatSubmit} className="w-full font-bold py-3">
            Open Register & Begin Sales
          </Button>
        </div>
      </Modal>

      {/* 8. Offline POS & Auto-Sync Manager Modal */}
      <OfflineSyncModal
        isOpen={isOfflineSyncModalOpen}
        onClose={() => setIsOfflineSyncModalOpen(false)}
      />
    </div>
  );
};
