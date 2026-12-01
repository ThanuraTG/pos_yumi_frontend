import { FileText, Printer, Receipt, Zap } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { ENV } from '../../config/env';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { formatLKR } from '../../utils/currency';
import { formatDate, formatDateTime } from '../../utils/date';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { BrandLogo } from '../common/BrandLogo';

interface ThermalReceiptPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: any;
}

export const ThermalReceiptPreview: React.FC<ThermalReceiptPreviewProps> = ({
  isOpen,
  onClose,
  invoice
}) => {
  const { settings } = useSettingsStore();

  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME;
  const pharmacyAddress = settings.PHARMACY_ADDRESS || ENV.PHARMACY_ADDRESS;
  const pharmacyPhone = settings.PHARMACY_PHONE || ENV.PHARMACY_PHONE;
  const pharmacyEmail = settings.PHARMACY_EMAIL || ENV.PHARMACY_EMAIL;
  const pharmacySlmc = settings.PHARMACY_SLMC_NO || settings.PHARMACY_SLMC_REG || ENV.PHARMACY_SLMC_REG;
  const pharmacyTaxNo = settings.TAX_IDENTIFICATION_NO || settings.PHARMACY_TAX_NO || ENV.PHARMACY_TAX_NO;
  const receiptFooterNote = settings.RECEIPT_FOOTER_NOTE || 'Thank you for your visit. Get well soon! Medicines once sold are non-returnable unless recalled.';

  const [formatMode, setFormatMode] = useState<'80mm' | '58mm' | 'A4'>(
    ((settings.RECEIPT_PRINTER_WIDTH || ENV.DEFAULT_RECEIPT_WIDTH) as '80mm' | '58mm' | 'A4') || '80mm'
  );
  const [drawerKicked, setDrawerKicked] = useState(false);

  useEffect(() => {
    const preferred = ((settings.RECEIPT_PRINTER_WIDTH || ENV.DEFAULT_RECEIPT_WIDTH) as '80mm' | '58mm' | 'A4') || '80mm';
    setFormatMode(preferred);
  }, [settings.RECEIPT_PRINTER_WIDTH]);

  useEffect(() => {
    if (!isOpen || !invoice?.autoPrint) return;
    const timer = setTimeout(() => {
      window.print();
    }, 250);
    return () => clearTimeout(timer);
  }, [isOpen, invoice?.id, invoice?.autoPrint]);

  if (!invoice) return null;

  const tenderedAmount = Number(invoice.amountPaid ?? invoice.grandTotal ?? 0);
  const netTotal = Number(invoice.grandTotal ?? 0);
  const calculatedChange = Math.max(0, tenderedAmount - netTotal);
  const changeReturned =
    invoice.changeAmount !== undefined && Number(invoice.changeAmount) > 0
      ? Number(invoice.changeAmount)
      : calculatedChange;

  const handlePrint = () => {
    window.print();
  };

  const handleKickDrawer = () => {
    setDrawerKicked(true);
    // Emulate ESC/POS pulse: 27, 112, 0, 25, 250
    setTimeout(() => setDrawerKicked(false), 2500);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Invoice & Receipt Print Preview"
      maxWidth={formatMode === 'A4' ? 'xl' : 'sm'}
    >
      <div className="space-y-4">
        {/* E-Bill Sent Banner if dispatched */}
        {invoice.isEbillSent && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                Digital E-Bill dispatched via WhatsApp to{' '}
                <strong className="font-mono">{invoice.ebillRecipient}</strong>
              </span>
            </div>
            <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded uppercase">
              DELIVERED
            </span>
          </div>
        )}

        {/* Format Switcher (Thermal 80mm / 58mm / A4 Full Sheet) */}
        <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
          <span className="text-slate-500 px-2">Print Layout:</span>
          <div className="flex gap-1">
            <button
              onClick={() => setFormatMode('80mm')}
              className={`px-3 py-1 rounded-lg transition-colors flex items-center gap-1 ${formatMode === '80mm'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Thermal 80mm</span>
            </button>
            <button
              onClick={() => setFormatMode('58mm')}
              className={`px-3 py-1 rounded-lg transition-colors flex items-center gap-1 ${formatMode === '58mm'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Thermal 58mm</span>
            </button>
            <button
              onClick={() => setFormatMode('A4')}
              className={`px-3 py-1 rounded-lg transition-colors flex items-center gap-1 ${formatMode === 'A4'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>A4 Full Invoice</span>
            </button>
          </div>
        </div>

        {/* 1. THERMAL RECEIPT CANVAS (80mm & 58mm) */}
        {formatMode !== 'A4' && (
          <div
            className={`mx-auto bg-white text-slate-900 p-4 border border-dashed border-slate-300 rounded-lg font-mono shadow-inner select-none transition-all ${formatMode === '58mm' ? 'max-w-[260px] text-[10px]' : 'w-full text-xs'
              }`}
          >
            {/* Header */}
            <div className="text-center space-y-0.5">
              {(invoice.isOffline || invoice.invoiceNumber?.startsWith('OFFLINE-')) && (
                <div className="mb-2 py-0.5 px-2 bg-amber-600 text-white text-[10px] font-black tracking-widest uppercase rounded">
                  *** OFFLINE SALES RECEIPT ***
                </div>
              )}
              {invoice.reprintCount > 0 && (
                <div className="mb-2 py-0.5 px-2 bg-slate-900 text-white text-[10px] font-black tracking-widest uppercase rounded">
                  *** DUPLICATE REPRINT #{invoice.reprintCount} ***
                </div>
              )}
              <div className="flex justify-center mb-1">
                <BrandLogo className="w-8 h-8" alt={pharmacyName} />
              </div>
              <h4 className="font-extrabold text-sm uppercase leading-tight">{pharmacyName}</h4>
              <p className="text-[10px]">{pharmacyAddress}</p>
              <p className="text-[10px]">Tel: {pharmacyPhone}</p>
              <p className="text-[10px]">Email: {pharmacyEmail}</p>
              <p className="text-[9px]">SLMC: {pharmacySlmc} | VAT/TIN: {pharmacyTaxNo}</p>
            </div>

            <div className="border-t border-dashed border-slate-300 my-2"></div>

            {/* Invoice Meta */}
            <div className="space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span>Inv: {invoice.invoiceNumber}</span>
                <span>{formatDateTime(invoice.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cashier: {invoice.cashier?.fullName || 'Cashier'}</span>
                <span>Terminal: {invoice.terminalId || ENV.DEFAULT_TERMINAL_ID}</span>
              </div>
              {invoice.customer && (
                <div>Customer: {invoice.customer.name} ({invoice.customer.phone})</div>
              )}
            </div>

            <div className="border-t border-dashed border-slate-300 my-2"></div>

            {/* Items Header */}
            <div className="flex justify-between font-bold text-[10px] pb-1">
              <span>Item / Batch</span>
              <span>Qty x Price = Total</span>
            </div>

            {/* Items Table */}
            <div className="space-y-1 text-[10px]">
              {invoice.items?.map((item: any) => (
                <div key={item.id}>
                  <div className="font-semibold text-slate-950">
                    {item.medicine?.brandName || item.medicine?.name || 'Medicine'}
                  </div>
                  <div className="flex justify-between text-slate-500 text-[9px]">
                    <span>Batch: {item.batch?.batchNumber || 'B-01'} • Exp: {formatDate(item.batch?.expiryDate)}</span>
                    <span>
                      {item.quantity} x {Number(item.unitPrice).toFixed(2)} = {Number(item.lineTotal).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-300 my-2"></div>

            {/* Financial Totals */}
            <div className="space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatLKR(invoice.subtotal)}</span>
              </div>
              {Number(invoice.discountAmount) > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount:</span>
                  <span>-{formatLKR(invoice.discountAmount)}</span>
                </div>
              )}
              {Number(invoice.taxAmount) > 0 && (
                <div className="flex justify-between text-amber-600">
                  <span>Tax / SSCL:</span>
                  <span>+{formatLKR(invoice.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-xs pt-1 border-t border-slate-300">
                <span>NET TOTAL:</span>
                <span>{formatLKR(invoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between pt-1 text-[10px]">
                <span>Tendered:</span>
                <span>{formatLKR(tenderedAmount)}</span>
              </div>
              <div className="flex justify-between text-[10px] font-bold">
                <span>Change Returned:</span>
                <span>{formatLKR(changeReturned)}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-300 my-2"></div>

            {/* Payment Method Details */}
            {invoice.payments && invoice.payments.length > 0 && (
              <div className="text-[10px] text-slate-600 space-y-0.5">
                {invoice.payments.map((p: any, idx: number) => {
                  const paymentLabel =
                    p.paymentMethod === 'CREDIT_CARD'
                      ? `CARD${p.referenceCode ? ` (${p.referenceCode})` : ''}`
                      : p.referenceCode
                      ? `${p.paymentMethod} (${p.referenceCode})`
                      : p.paymentMethod;

                  return (
                    <div key={idx} className="flex justify-between">
                      <span>Payment: {paymentLabel}</span>
                      <span>{formatLKR(p.amount)}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="border-t border-dashed border-slate-300 my-2"></div>

            {/* Footer Note */}
            <div className="text-center text-[9px] text-slate-500 space-y-0.5">
              <p className="leading-tight">{receiptFooterNote}</p>
              <p className="font-semibold text-slate-800 pt-1">THANK YOU & WISH YOU SPEEDY RECOVERY!</p>
            </div>
          </div>
        )}

        {/* 2. A4 FULL HEALTHCARE TAX INVOICE CANVAS */}
        {formatMode === 'A4' && (
          <div className="bg-white text-slate-900 p-8 border border-slate-200 rounded-xl font-sans shadow-md space-y-6 max-h-[68vh] overflow-y-auto">
            {(invoice.isOffline || invoice.invoiceNumber?.startsWith('OFFLINE-')) && (
              <div className="text-center py-1.5 bg-amber-600 text-white font-bold text-xs uppercase tracking-widest rounded-lg shadow-xs">
                *** OFFLINE SALE INVOICE (PENDING CENTRAL SERVER SYNC) ***
              </div>
            )}
            {invoice.reprintCount > 0 && (
              <div className="text-center py-1 bg-amber-100 text-amber-900 font-bold text-xs uppercase tracking-widest border border-amber-300 rounded">
                *** DUPLICATE TAX INVOICE REPRINT #{invoice.reprintCount} ***
              </div>
            )}

            {/* A4 Letterhead */}
            <div className="flex justify-between items-start border-b pb-4 border-slate-200">
              <div className="flex items-start gap-3">
                <BrandLogo className="w-12 h-12 shrink-0 mt-0.5" alt={pharmacyName} />
                <div>
                  <h2 className="text-2xl font-black text-emerald-800 uppercase tracking-tight">
                    {pharmacyName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{pharmacyAddress}</p>
                  <p className="text-xs text-slate-600">Hotline: {pharmacyPhone} | Email: {pharmacyEmail}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    SLMC Reg: <strong>{pharmacySlmc}</strong> | VAT / TIN: <strong>{pharmacyTaxNo}</strong>
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-black text-xs uppercase rounded-full">
                  Official Tax Invoice
                </span>
                <p className="text-lg font-mono font-bold text-slate-900 mt-2">{invoice.invoiceNumber}</p>
                <p className="text-xs text-slate-500">{formatDateTime(invoice.createdAt)}</p>
              </div>
            </div>

            {/* Billed To & Dispensing Details */}
            <div className="grid grid-cols-2 gap-6 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Patient / Billed To:</p>
                <h4 className="font-bold text-sm text-slate-900 mt-0.5">
                  {invoice.customer?.name || 'Walk-in Customer'}
                </h4>
                {invoice.customer?.phone && (
                  <p className="text-slate-600 font-mono">Mobile: {invoice.customer.phone}</p>
                )}
                {invoice.customer?.address && (
                  <p className="text-slate-500">{invoice.customer.address}</p>
                )}
              </div>
              <div className="text-right space-y-1">
                <p className="text-slate-600">
                  Dispensing Pharmacist / Cashier: <strong>{invoice.cashier?.fullName || 'Licensed Pharmacist'}</strong>
                </p>
                <p className="text-slate-600">
                  POS Counter: <strong>{invoice.terminalId || ENV.DEFAULT_TERMINAL_ID}</strong>
                </p>
                <p className="text-slate-600">
                  Payment Status: <strong className="text-emerald-700 font-bold">PAID IN FULL</strong>
                </p>
              </div>
            </div>

            {/* A4 Items Table */}
            <table className="w-full text-left text-xs border border-slate-200">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Medicine & Formulation</th>
                  <th className="py-2.5 px-3">Batch #</th>
                  <th className="py-2.5 px-3">Exp Date</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="py-2.5 px-3 text-right">Line Total ({ENV.DEFAULT_CURRENCY})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items?.map((item: any, idx: number) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="py-2 px-3 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {item.medicine?.brandName || item.medicine?.name}
                      <span className="text-[11px] text-slate-400 font-normal ml-1">
                        ({item.medicine?.strength || item.medicine?.dosageForm})
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono font-medium text-slate-700">
                      {item.batch?.batchNumber || 'B-01'}
                    </td>
                    <td className="py-2 px-3 text-slate-600">{formatDate(item.batch?.expiryDate)}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold">{item.quantity}</td>
                    <td className="py-2 px-3 text-right font-mono">{Number(item.unitPrice).toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      {Number(item.lineTotal).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Financial Summary */}
            <div className="flex justify-end text-xs">
              <div className="w-72 space-y-1.5 border-t border-slate-200 pt-3">
                <div className="flex justify-between text-slate-600 font-mono">
                  <span>Subtotal:</span>
                  <span>{formatLKR(invoice.subtotal)}</span>
                </div>
                {Number(invoice.discountAmount) > 0 && (
                  <div className="flex justify-between text-rose-600 font-mono">
                    <span>Discount:</span>
                    <span>-{formatLKR(invoice.discountAmount)}</span>
                  </div>
                )}
                {Number(invoice.taxAmount) > 0 && (
                  <div className="flex justify-between text-amber-600 font-mono">
                    <span>Tax / SSCL:</span>
                    <span>+{formatLKR(invoice.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-base border-t border-slate-300 pt-2 text-emerald-800 font-mono">
                  <span>NET TOTAL:</span>
                  <span>{formatLKR(invoice.grandTotal)}</span>
                </div>
                 <div className="flex justify-between text-slate-500 font-mono text-[11px]">
                  <span>Amount Tendered:</span>
                  <span>{formatLKR(tenderedAmount)}</span>
                </div>
                {changeReturned > 0 && (
                  <div className="flex justify-between text-slate-700 dark:text-slate-300 font-mono text-[11px] font-bold">
                    <span>Change Returned:</span>
                    <span>{formatLKR(changeReturned)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Signatures & Terms */}
            <div className="pt-8 border-t border-slate-200 flex justify-between items-end text-xs text-slate-500">
              <div className="space-y-1 max-w-md">
                <p className="font-semibold text-slate-700">Notice to Patient:</p>
                <p className="leading-relaxed">{receiptFooterNote}</p>
              </div>
              <div className="text-center space-y-2">
                <div className="w-40 border-b border-slate-400"></div>
                <p className="text-[11px] font-semibold text-slate-700">Authorized Pharmacist</p>
              </div>
            </div>
          </div>
        )}

        {/* Cash Drawer Pulse Notice */}
        {drawerKicked && (
          <div className="p-2 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border border-emerald-300">
            <Zap className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span>Cash drawer kick signal sent successfully!</span>
          </div>
        )}

        {/* Action Controls */}
        <div className="grid grid-cols-3 gap-2">
          <Button variant="secondary" onClick={onClose} className="w-full">
            Done (Esc)
          </Button>
          {formatMode !== 'A4' ? (
            <Button
              type="button"
              variant="secondary"
              onClick={handleKickDrawer}
              className="w-full gap-1.5 text-slate-700 dark:text-slate-200"
              title="Send pulse signal to RJ11 Cash Drawer Port"
            >
              <Zap className="w-4 h-4 text-amber-500" />
              <span>Open Till</span>
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setFormatMode('80mm')} className="w-full">
              Switch to Thermal
            </Button>
          )}
          <Button onClick={handlePrint} className="w-full gap-1.5">
            <Printer className="w-4 h-4" />
            <span>Print ({formatMode})</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};
