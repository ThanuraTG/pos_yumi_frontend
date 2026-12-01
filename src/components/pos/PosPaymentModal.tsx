import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useCartStore } from '../../stores/useCartStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatLKR } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { apiClient } from '../../services/api.client';
import { offlineStorage } from '../../services/offline/offlineStorage';
import { offlineSyncService } from '../../services/offline/offlineSync.service';
import {
  CreditCard,
  Banknote,
  Building2,
  Search,
  UserCheck,
  UserX,
  Smartphone,
  Printer,
  X,
  UserPlus,
  Loader2,
  CheckCircle2,
  MessageSquare
} from 'lucide-react';
import { ENV } from '../../config/env';
import { toast } from '../../stores/useToastStore';
import { useSettingsStore } from '../../stores/useSettingsStore';

interface PosPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (invoice: any) => void;
}

export const PosPaymentModal: React.FC<PosPaymentModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const {
    items,
    customerId,
    customerName,
    customerPhone,
    customerCode,
    prescriptionId,
    getSubtotal,
    getTaxAmount,
    getGrandTotal,
    clearCart,
    setCustomer,
    idempotencyKey,
    invoiceDiscountAmount
  } = useCartStore();

  const subtotal = getSubtotal();
  const taxAmount = getTaxAmount();
  const grandTotal = getGrandTotal();

  const { settings } = useSettingsStore();
  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME || 'PharmaSys Retail Pharmacy';
  const pharmacyPhone = settings.PHARMACY_PHONE || ENV.PHARMACY_PHONE || '+94 11 234 5678';

  // Payment method: filtered by PAYMENT_*_ENABLED settings
  const enabledPaymentMethods = [
    ...(settings.PAYMENT_CASH_ENABLED !== 'false' ? [{ id: 'CASH', label: 'Cash', icon: Banknote }] : []),
    ...(settings.PAYMENT_CARD_ENABLED !== 'false' ? [{ id: 'CREDIT_CARD', label: 'Card', icon: CreditCard }] : []),
    ...(settings.PAYMENT_BANK_TRANSFER_ENABLED !== 'false' ? [{ id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: Building2 }] : [])
  ];
  const [tenderMethod, setTenderMethod] = useState<'CASH' | 'CREDIT_CARD' | 'BANK_TRANSFER'>(
    (enabledPaymentMethods[0]?.id as 'CASH' | 'CREDIT_CARD' | 'BANK_TRANSFER') || 'CASH'
  );

  const [amountReceived, setAmountReceived] = useState<string>(grandTotal.toString());
  const [referenceCode, setReferenceCode] = useState<string>('');
  const [cardType, setCardType] = useState<string>('Visa');
  const [bankName, setBankName] = useState<string>('BOC');

  // Customer search & selection within payment modal
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Quick customer registration
  const [isQuickRegOpen, setIsQuickRegOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  // Delivery options: E-Bill (WhatsApp) vs Physical Print
  // If registered customer exists, default to EBILL; otherwise PRINT
  const isRegisteredCustomer = Boolean(customerId && customerName !== 'Walk-in Customer');
  const [deliveryMode, setDeliveryMode] = useState<'EBILL' | 'PRINT'>(
    isRegisteredCustomer ? 'EBILL' : 'PRINT'
  );
  const [alsoPrintReceipt, setAlsoPrintReceipt] = useState(false);

  const [managerPin, setManagerPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Update amountReceived when grandTotal changes or modal opens
  useEffect(() => {
    if (isOpen) {
      if (!enabledPaymentMethods.some((m) => m.id === tenderMethod) && enabledPaymentMethods.length > 0) {
        setTenderMethod(enabledPaymentMethods[0].id as 'CASH' | 'CREDIT_CARD' | 'BANK_TRANSFER');
      }
      setAmountReceived(grandTotal.toString());
      setErrorMessage(null);
      setSearchQuery('');
      setSearchResults([]);
      setIsQuickRegOpen(false);
      setReferenceCode('');
      setCardType('Visa');
      // Auto-set delivery mode based on customer presence
      if (customerId && customerName !== 'Walk-in Customer') {
        setDeliveryMode('EBILL');
      } else {
        setDeliveryMode('PRINT');
      }
    }
  }, [isOpen, grandTotal, customerId, customerName]);

  // Real-time customer search by Phone number or Name
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res: any = await apiClient.get(
          `/customers?search=${encodeURIComponent(searchQuery.trim())}`
        );
        const list = Array.isArray(res) ? res : res.customers || [];
        setSearchResults(list);
        setShowSearchResults(true);
      } catch (err) {
        console.error('Customer search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectCustomer = (c: any) => {
    setCustomer(
      String(c.id),
      c.name,
      c.phone,
      c.customerCode || `CUS-${String(c.id).padStart(4, '0')}`,
      Boolean(c.hasWhatsapp || c.whatsappNumber || c.whatsappConsent)
    );
    setDeliveryMode('EBILL');
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
    toast.success(`Registered customer "${c.name}" attached`);
  };

  const handleUnlinkCustomer = () => {
    setCustomer(null, 'Walk-in Customer', null, null, false);
    setDeliveryMode('PRINT');
    setSearchQuery('');
    setSearchResults([]);
    setShowSearchResults(false);
  };

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim() || !quickPhone.trim()) {
      setErrorMessage('Please enter both customer name and mobile phone number.');
      return;
    }

    setIsRegistering(true);
    setErrorMessage(null);
    try {
      const newCust: any = await apiClient.post('/customers', {
        name: quickName.trim(),
        phone: quickPhone.trim(),
        hasWhatsapp: true,
        whatsappConsent: true
      });

      setCustomer(
        String(newCust.id),
        newCust.name,
        newCust.phone,
        newCust.customerCode || `CUS-${String(newCust.id).padStart(4, '0')}`,
        true
      );
      setDeliveryMode('EBILL');
      setIsQuickRegOpen(false);
      setQuickName('');
      setQuickPhone('');
      toast.success(`Customer "${newCust.name}" registered & ready for E-Bill!`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to register customer');
    } finally {
      setIsRegistering(false);
    }
  };

  const maxDiscountThreshold = Number(settings.MAX_CASHIER_DISCOUNT_PERCENT || 10);
  const discountPercent = subtotal > 0 ? ((subtotal - (grandTotal - taxAmount)) / subtotal) * 100 : 0;
  const isHighDiscount = discountPercent > maxDiscountThreshold;

  const receivedNum = parseFloat(amountReceived) || 0;
  const changeDue = Math.max(0, receivedNum - grandTotal);

  const handleQuickCash = (increment: number) => {
    setAmountReceived((prev) => (parseFloat(prev || '0') + increment).toString());
  };

  const handleSubmit = async () => {
    if (isHighDiscount) {
      if (!managerPin) {
        setErrorMessage(`Discounts exceeding ${maxDiscountThreshold}% require a Manager Override PIN per compliance.`);
        return;
      }
      try {
        await apiClient.post('/auth/verify-manager-pin', { pin: managerPin });
      } catch (pinErr: any) {
        const msg = pinErr.response?.data?.message || 'Invalid Manager Override PIN. Authorization failed.';
        setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
        return;
      }
    }

    if (tenderMethod === 'CASH' && receivedNum < grandTotal) {
      setErrorMessage(
        `Received cash (${formatLKR(receivedNum)}) cannot be less than Grand Total (${formatLKR(grandTotal)})`
      );
      return;
    }

    let paymentsPayload: any[] = [];
    let totalPaid = 0;

    if (tenderMethod === 'CASH') {
      paymentsPayload = [{ method: 'CASH', amount: grandTotal }];
      totalPaid = receivedNum;
    } else if (tenderMethod === 'BANK_TRANSFER') {
      paymentsPayload = [
        {
          method: 'BANK_TRANSFER',
          amount: grandTotal,
          referenceCode: `${bankName}: ${referenceCode || 'TXN-TRANSFER'}`
        }
      ];
      totalPaid = grandTotal;
    } else {
      // CREDIT_CARD
      paymentsPayload = [
        {
          method: 'CREDIT_CARD',
          amount: grandTotal,
          referenceCode: cardType
        }
      ];
      totalPaid = grandTotal;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const currentUser = useAuthStore.getState().user;

    const processOfflineCheckout = async () => {
      const now = new Date();
      const dateStr = formatLocalDate(now).replace(/-/g, '');
      const randStr = Math.floor(1000 + Math.random() * 9000);
      const offlineInvoiceNumber = `OFFLINE-INV-${dateStr}-${randStr}`;

      const offlineInvoice = {
        id: `offline-${Date.now()}`,
        invoiceNumber: offlineInvoiceNumber,
        idempotencyKey,
        cashierId: currentUser?.id || '1',
        cashier: {
          fullName: currentUser?.fullName || 'Cashier'
        },
        customer: customerId ? { name: customerName || 'Customer', phone: customerPhone || '' } : null,
        customerId: customerId || null,
        prescriptionId: prescriptionId || null,
        status: 'COMPLETED',
        subtotal,
        discountAmount: invoiceDiscountAmount || 0,
        taxAmount: taxAmount || 0,
        grandTotal,
        amountPaid: totalPaid,
        changeAmount: Math.max(0, totalPaid - grandTotal),
        reprintCount: 0,
        createdAt: now.toISOString(),
        isOffline: true,
        items: items.map((i, idx) => ({
          id: `item-${Date.now()}-${idx}`,
          medicineId: i.medicineId,
          batchId: i.batchId,
          unitId: i.unitId || null,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal:
            i.quantity * i.unitPrice - (i.quantity * i.unitPrice * (i.discountPercentage || 0)) / 100,
          discountAmount: (i.quantity * i.unitPrice * (i.discountPercentage || 0)) / 100,
          medicine: {
            id: i.medicineId,
            name: i.medicineName,
            brandName: i.brandName
          },
          batch: {
            id: i.batchId,
            batchNumber: i.batchNumber,
            expiryDate: i.expiryDate
          }
        })),
        payments: paymentsPayload.map((p) => ({
          paymentMethod: p.method,
          amount: p.amount,
          referenceCode: p.referenceCode || null,
          status: 'SUCCESS'
        }))
      };

      // Save into local IndexedDB offline sales queue
      await offlineStorage.saveOfflineSale({
        id: offlineInvoice.id,
        idempotencyKey,
        invoiceNumber: offlineInvoiceNumber,
        cashierId: String(currentUser?.id || '1'),
        cashierName: currentUser?.fullName || 'Cashier',
        customerId: customerId || undefined,
        customerName: customerName || 'Walk-in Customer',
        prescriptionId: prescriptionId || undefined,
        items: items.map((i) => ({
          medicineId: String(i.medicineId),
          medicineName: i.medicineName,
          brandName: i.brandName,
          batchId: String(i.batchId),
          batchNumber: i.batchNumber,
          unitId: i.unitId ? String(i.unitId) : undefined,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          unitCostSnapshot: i.unitCost || 0,
          discountAmount: (i.quantity * i.unitPrice * (i.discountPercentage || 0)) / 100,
          lineTotal:
            i.quantity * i.unitPrice - (i.quantity * i.unitPrice * (i.discountPercentage || 0)) / 100
        })),
        payments: paymentsPayload,
        subtotal,
        discountAmount: invoiceDiscountAmount || 0,
        taxAmount: taxAmount || 0,
        grandTotal,
        amountPaid: totalPaid,
        changeAmount: Math.max(0, totalPaid - grandTotal),
        offlineCreatedAt: now.toISOString(),
        syncStatus: 'PENDING',
        rawInvoice: offlineInvoice
      });

      for (const it of items) {
        const deductionQty = it.quantity * (it.baseUnitFactor || 1);
        await offlineStorage.deductBatchStock(String(it.batchId), deductionQty);
      }

      await offlineSyncService.refreshPendingCount();
      clearCart();
      onSuccess(offlineInvoice);
    };

    if (!navigator.onLine) {
      try {
        await processOfflineCheckout();
      } catch (offlineErr: any) {
        setErrorMessage(offlineErr.message || 'Offline checkout processing failed');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    try {
      const payload = {
        idempotencyKey,
        customerId: customerId || undefined,
        prescriptionId: prescriptionId || undefined,
        items: items.map((i) => ({
          batchId: i.batchId,
          unitId: i.unitId || undefined,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountAmount: (i.quantity * i.unitPrice * (i.discountPercentage || 0)) / 100
        })),
        payments: paymentsPayload,
        amountPaid: totalPaid,
        discountAmount: invoiceDiscountAmount || 0,
        taxAmount: taxAmount || 0,
        managerPin: isHighDiscount ? managerPin : undefined
      };

      const invoice: any = await apiClient.post('/sales/checkout', payload);

      // Ensure amountPaid and changeAmount are correctly reflected on the invoice
      invoice.amountPaid = totalPaid;
      invoice.changeAmount = Math.max(0, totalPaid - grandTotal);

      // E-Bill Dispatch via WhatsApp to registered customer phone
      const targetPhone = customerPhone || invoice.customer?.phone;
      if (deliveryMode === 'EBILL' && targetPhone) {
        try {
          const itemsSummary = items
            .map(
              (it) =>
                `• ${it.brandName || it.medicineName} (${it.quantity} x Rs.${Number(it.unitPrice).toFixed(2)}) = Rs.${(
                  it.quantity * it.unitPrice -
                  (it.quantity * it.unitPrice * (it.discountPercentage || 0)) / 100
                ).toFixed(2)}`
            )
            .join('\n');

          const ebillText = [
            `🏥 *${pharmacyName}*`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `🧾 *DIGITAL TAX INVOICE / E-RECEIPT*`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `*Invoice #:* ${invoice.invoiceNumber || 'INV'}`,
            `*Date:* ${new Date().toLocaleString()}`,
            `*Customer:* ${customerName || 'Customer'} (${targetPhone})`,
            `*Payment:* ${
              tenderMethod === 'CASH'
                ? 'Cash'
                : tenderMethod === 'CREDIT_CARD'
                ? `Card (${cardType}${referenceCode.trim() ? ` - ${referenceCode.trim()}` : ''})`
                : `Bank Transfer (${bankName})`
            }`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `*Items Dispensed:*`,
            itemsSummary,
            `━━━━━━━━━━━━━━━━━━━━`,
            `Subtotal: ${formatLKR(subtotal)}`,
            invoiceDiscountAmount > 0 ? `Discount: -${formatLKR(invoiceDiscountAmount)}` : '',
            taxAmount > 0 ? `Tax/SSCL: +${formatLKR(taxAmount)}` : '',
            `*GRAND TOTAL: ${formatLKR(grandTotal)}*`,
            tenderMethod === 'CASH' ? `Amount Paid: ${formatLKR(receivedNum)}` : `Amount Paid: ${formatLKR(grandTotal)}`,
            tenderMethod === 'CASH' && changeDue > 0 ? `Change Return: ${formatLKR(changeDue)}` : '',
            `━━━━━━━━━━━━━━━━━━━━`,
            `Thank you for your visit! Stay healthy.`,
            `Hotline: ${pharmacyPhone}`
          ]
            .filter(Boolean)
            .join('\n');

          const waRes: any = await apiClient.post('/notifications/whatsapp/send-custom', {
            phone: targetPhone,
            customerId: customerId || undefined,
            templateName: 'invoice_receipt_share',
            customText: ebillText,
            isTransactional: true
          });

          if (waRes?.success === false || waRes?.status === 'FAILED') {
            toast.error(`Invoice created, but WhatsApp e-bill failed: ${waRes?.errorMessage || waRes?.message || 'Check connection'}`);
          } else {
            invoice.isEbillSent = true;
            invoice.ebillRecipient = targetPhone;
            toast.success(`E-Bill dispatched to WhatsApp (${targetPhone})!`);
          }
        } catch (waErr: any) {
          console.warn('WhatsApp e-bill dispatch warning:', waErr);
          toast.error(`Invoice created, but WhatsApp e-bill failed: ${waErr.message || 'Check connection'}`);
        }
      }

      invoice.autoPrint = deliveryMode === 'PRINT' || alsoPrintReceipt;
      clearCart();
      onSuccess(invoice);
    } catch (err: any) {
      const isNetworkError =
        !navigator.onLine ||
        err.message?.toLowerCase().includes('network') ||
        err.message?.toLowerCase().includes('failed to fetch') ||
        err.message?.toLowerCase().includes('connection') ||
        err.message?.toLowerCase().includes('timeout') ||
        err.message?.toLowerCase().includes('offline');

      if (isNetworkError) {
        console.warn('Network unreachable during checkout. Switching to offline checkout...', err);
        try {
          await processOfflineCheckout();
          return;
        } catch (offlineErr: any) {
          setErrorMessage(offlineErr.message || 'Offline checkout fallback failed');
        }
      } else {
        setErrorMessage(err.message || 'Payment checkout failed');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isCustomerAttached = Boolean(customerId && customerName !== 'Walk-in Customer');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Complete Payment & Tender" maxWidth="lg">
      <div className="space-y-4">
        {/* Total Display */}
        <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl text-center border border-slate-100 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
            Total Amount Payable
          </p>
          <h2 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
            {formatLKR(grandTotal)}
          </h2>
          <div className="flex justify-center gap-4 text-[11px] text-slate-500 mt-1">
            <span>Subtotal: {formatLKR(subtotal)}</span>
            {invoiceDiscountAmount > 0 && (
              <span className="text-rose-500">Disc: -{formatLKR(invoiceDiscountAmount)}</span>
            )}
            {taxAmount > 0 && <span className="text-amber-600">Tax/SSCL: +{formatLKR(taxAmount)}</span>}
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* CUSTOMER SEARCH & E-BILL / RECEIPT DISPATCH SECTION           */}
        {/* ------------------------------------------------------------- */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>Customer & Bill Delivery Method</span>
            </span>
            {!isCustomerAttached && !isQuickRegOpen && (
              <button
                type="button"
                onClick={() => setIsQuickRegOpen(true)}
                className="text-[11px] text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-lg transition-all"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Quick Register</span>
              </button>
            )}
          </div>

          {/* Quick Register Inline Form */}
          {isQuickRegOpen && (
            <form
              onSubmit={handleQuickRegister}
              className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-emerald-300 dark:border-emerald-700 space-y-2.5 animate-in fade-in duration-200"
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                <span className="flex items-center gap-1.5 text-emerald-600">
                  <UserPlus className="w-4 h-4" />
                  <span>Register Customer for E-Bill</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsQuickRegOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kasun Silva"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border rounded-lg"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                    Mobile Phone (WhatsApp) *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="0771234567"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() => setIsQuickRegOpen(false)}
                >
                  Cancel
                </Button>
                <Button size="sm" type="submit" isLoading={isRegistering}>
                  Register & Attach
                </Button>
              </div>
            </form>
          )}

          {/* Customer Search Bar (Phone Number / Name) */}
          {!isCustomerAttached && !isQuickRegOpen && (
            <div className="relative">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search registered customer by Mobile # (07XXXXXXXX) or Name..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Live Search Results Dropdown */}
              {showSearchResults && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {isSearching ? (
                    <div className="p-3 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                      <span>Searching registered database...</span>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-400">
                      No registered customer found for "{searchQuery}".
                    </div>
                  ) : (
                    searchResults.map((cust: any) => (
                      <div
                        key={cust.id}
                        onClick={() => handleSelectCustomer(cust)}
                        className="p-2.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer flex items-center justify-between text-xs transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80 px-1.5 py-0.2 rounded border border-emerald-200 dark:border-emerald-800">
                              {cust.customerCode || `CUS-${String(cust.id).padStart(4, '0')}`}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {cust.name}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5">{cust.phone}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>Select & Send E-Bill</span>
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Active Customer Status & Delivery Mode Selection */}
          {isCustomerAttached ? (
            /* REGISTERED CUSTOMER CARD */
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-xl space-y-2.5 animate-in fade-in duration-200">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                        {customerName}
                      </span>
                      <span className="text-[10px] bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.2 rounded font-mono font-bold">
                        {customerCode || `CUS-${customerId}`}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300">
                      📱 Registered Mobile: <strong>{customerPhone || 'Attached'}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleUnlinkCustomer}
                  className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold px-2 py-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  Unlink / Walk-in
                </button>
              </div>

              {/* Delivery Selector for Registered Customer */}
              <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 space-y-2">
                <div
                  onClick={() => setDeliveryMode('EBILL')}
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                    deliveryMode === 'EBILL'
                      ? 'bg-white dark:bg-slate-900 border-emerald-500 shadow-xs'
                      : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        deliveryMode === 'EBILL'
                          ? 'border-emerald-600 bg-emerald-600'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {deliveryMode === 'EBILL' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Send E-Bill to Registered Number (WhatsApp)</span>
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Digital tax invoice with medicines, pricing & totals dispatched instantly to{' '}
                        <strong className="text-emerald-700 dark:text-emerald-300 font-mono">
                          {customerPhone}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 px-2 py-0.5 rounded">
                    E-BILL READY
                  </span>
                </div>

                {/* Optional Paper Print for Registered Customers */}
                <label className="flex items-center gap-2 px-1 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={alsoPrintReceipt}
                    onChange={(e) => setAlsoPrintReceipt(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700"
                  />
                  <span>Also print a physical paper receipt (in addition to E-Bill)</span>
                </label>
              </div>
            </div>
          ) : (
            /* UNREGISTERED / WALK-IN CARD */
            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                    <UserX className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Unregistered / Walk-in Customer
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Customer phone number not attached to this checkout.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  WALK-IN
                </span>
              </div>

              {/* Delivery Selector for Walk-in */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Printer className="w-4 h-4 text-emerald-600" />
                  <span>Physical Paper Bill will be printed automatically</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                  PAPER RECEIPT
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* PAYMENT METHOD SELECTOR (CASH / CARD / BANK TRANSFER ONLY)     */}
        {/* Removed: LankaPay QR, Credit (Khata), Split Tender            */}
        {/* ------------------------------------------------------------- */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Select Payment Method:
          </label>
          <div className={`grid gap-2 ${enabledPaymentMethods.length === 1 ? 'grid-cols-1' : enabledPaymentMethods.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {enabledPaymentMethods.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTenderMethod(id as any);
                  if (id === 'CASH') setAmountReceived(grandTotal.toString());
                }}
                className={`py-3 px-2 rounded-xl text-xs font-bold transition-all border flex flex-col items-center justify-center gap-1.5 ${
                  tenderMethod === id
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-500/20'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs whitespace-nowrap">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 1. CASH Tender Input & Change Calculation */}
        {tenderMethod === 'CASH' && (
          <div className="space-y-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cash Tendered by Customer ({ENV.DEFAULT_CURRENCY})
              </label>
              <input
                type="number"
                step="any"
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                className="w-full px-4 py-3 text-xl font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 font-mono text-center"
                autoFocus
              />
            </div>

            {/* Quick Cash Buttons */}
            <div className="flex gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setAmountReceived(grandTotal.toString())}
                className="px-2.5 py-1 text-xs bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg font-semibold"
              >
                Exact Cash
              </button>
              {ENV.QUICK_CASH_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickCash(amt)}
                  className="px-2.5 py-1 text-xs bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg font-semibold"
                >
                  +{amt}
                </button>
              ))}
            </div>

            {/* Change Due Indicator */}
            <div className="flex items-center justify-between p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl">
              <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                Change to Return:
              </span>
              <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">
                {formatLKR(changeDue)}
              </span>
            </div>
          </div>
        )}

        {/* 2. CARD Tender Section */}
        {tenderMethod === 'CREDIT_CARD' && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-3 border border-slate-200 dark:border-slate-700 text-xs">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                Card Type / Scheme *
              </label>
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value)}
                className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
                autoFocus
              >
                <option value="Visa">Visa (Credit / Debit)</option>
                <option value="Mastercard">Mastercard (Credit / Debit)</option>
                <option value="LankaPay / JCB">LankaPay / JCB (National Card Scheme)</option>
                <option value="American Express (Amex)">American Express (Amex)</option>
                <option value="UnionPay">UnionPay</option>
                <option value="Other">Other Card</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
              <span>
                Swipe, tap, or insert customer <strong>{cardType}</strong> card in POS EDC terminal and confirm successful approval.
              </span>
            </div>
          </div>
        )}

        {/* 3. BANK TRANSFER Section */}
        {tenderMethod === 'BANK_TRANSFER' && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-3 border border-slate-200 dark:border-slate-700 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Destination Bank</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl"
                >
                  <option value="BOC">BOC</option>
                  <option value="CDB">CDB</option>
                  <option value="Commercial">Commercial</option>
                  <option value="DFCC Bank">DFCC Bank</option>
                  <option value="HNB">HNB</option>
                  <option value="HNB Finance PLC">HNB Finance PLC</option>
                  <option value="NSB">NSB</option>
                  <option value="Nations Trust Bank">Nations Trust Bank</option>
                  <option value="NDB">NDB</option>
                  <option value="Pan Asia Bank">Pan Asia Bank</option>
                  <option value="People's Bank">People's Bank</option>
                  <option value="RDB">RDB</option>
                  <option value="Sampath">Sampath</option>
                  <option value="Seylan Bank PLC">Seylan Bank PLC</option>
                  <option value="Union Bank">Union Bank</option>
                  <option value="Other Bank">Other Bank</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Transfer Slip / Reference # *</label>
                <input
                  type="text"
                  placeholder="e.g. SLIP-2026-9021"
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl font-mono"
                  autoFocus
                />
              </div>
            </div>
          </div>
        )}

        {/* High Discount Warning & Manager PIN Override */}
        {isHighDiscount && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl space-y-2">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              High Discount Detected ({discountPercent.toFixed(1)}% &gt; {maxDiscountThreshold}% threshold). Supervisor
              authorization PIN required:
            </p>
            <input
              type="password"
              placeholder="Enter Manager Override PIN"
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value)}
              className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-mono"
            />
          </div>
        )}

        {errorMessage && (
          <p className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/50 p-2.5 rounded-lg border border-rose-200 dark:border-rose-900">
            {errorMessage}
          </p>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>

          <Button
            onClick={handleSubmit}
            isLoading={isSubmitting}
            className="flex-1 font-bold py-3 flex items-center justify-center gap-2"
          >
            {deliveryMode === 'EBILL' && isCustomerAttached ? (
              alsoPrintReceipt ? (
                <>
                  <Smartphone className="w-4 h-4" />
                  <span>Confirm & Send E-Bill + Print</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-4 h-4" />
                  <span>Confirm & Send E-Bill</span>
                </>
              )
            ) : (
              <>
                <Printer className="w-4 h-4" />
                <span>Confirm & Print Receipt</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
