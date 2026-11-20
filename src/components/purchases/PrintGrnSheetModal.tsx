import React from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Printer, Download, X } from 'lucide-react';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { ENV } from '../../config/env';
import { useSettingsStore } from '../../stores/useSettingsStore';

interface PrintGrnSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchase: any;
}

export const PrintGrnSheetModal: React.FC<PrintGrnSheetModalProps> = ({
  isOpen,
  onClose,
  purchase
}) => {
  if (!purchase) return null;

  const isPO = purchase.status === 'ORDERED' || purchase.status === 'DRAFT';
  const docTitle = isPO ? 'PURCHASE ORDER (PO)' : 'GOODS RECEIVED NOTE (GRN)';
  const docNumber = purchase.purchaseNumber || 'N/A';
  const invoiceRef = purchase.supplierInvoiceNo || purchase.invoiceReference || 'N/A';
  const supplier = purchase.supplier;
  const items = purchase.items || [];

  const { settings } = useSettingsStore();
  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME;
  const pharmacyAddress = settings.PHARMACY_ADDRESS || ENV.PHARMACY_ADDRESS;
  const pharmacyPhone = settings.PHARMACY_PHONE || ENV.PHARMACY_PHONE;
  const pharmacyEmail = settings.PHARMACY_EMAIL || ENV.PHARMACY_EMAIL;
  const pharmacySlmc = settings.PHARMACY_SLMC_NO || settings.PHARMACY_SLMC_REG || ENV.PHARMACY_SLMC_REG;
  const pharmacyTaxNo = settings.TAX_IDENTIFICATION_NO || settings.PHARMACY_TAX_NO || ENV.PHARMACY_TAX_NO;

  const handlePrint = () => {
    window.print();
  };

  const grossSubtotal = Number(purchase.subtotal || 0);
  const discount = Number(purchase.discountAmount || 0);
  const tax = Number(purchase.taxAmount || 0);
  const netTotal = Number(purchase.totalAmount || 0);
  const paid = Number(purchase.amountPaid || 0);
  const balanceDue = Math.max(0, netTotal - paid);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Print ${docTitle}`} maxWidth="2xl">
      <div className="space-y-4">
        {/* Top Control Bar */}
        <div className="flex justify-between items-center bg-slate-100 dark:bg-slate-800 p-3 rounded-xl print:hidden">
          <p className="text-xs text-slate-500">
            Document preview for standard A4 invoice / GRN sheet.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose} className="gap-1">
              <X className="w-4 h-4" />
              <span>Close</span>
            </Button>
            <Button variant="primary" size="sm" onClick={handlePrint} className="gap-1">
              <Printer className="w-4 h-4" />
              <span>Print A4 Document</span>
            </Button>
          </div>
        </div>

        {/* Printable Paper Canvas */}
        <div
          id="grn-printable-document"
          className="bg-white text-slate-900 p-8 rounded-xl border border-slate-200 shadow-sm font-sans print:border-none print:shadow-none print:p-0"
        >
          {/* Header */}
          <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4 mb-5">
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                {pharmacyName}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {pharmacyAddress}
              </p>
              <p className="text-xs text-slate-600">
                Tel: {pharmacyPhone} | Email: {pharmacyEmail}
              </p>
              <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                NMRA/SLMC Reg: {pharmacySlmc} | VAT No: {pharmacyTaxNo}
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-slate-900 text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded">
                {docTitle}
              </div>
              <div className="mt-2 text-xs">
                <span className="text-slate-500">Doc No: </span>
                <span className="font-mono font-bold text-slate-900">{docNumber}</span>
              </div>
              <div className="text-xs">
                <span className="text-slate-500">Date: </span>
                <span className="font-semibold text-slate-900">
                  {formatDate(purchase.receivedAt || purchase.createdAt)}
                </span>
              </div>
              <div className="text-xs">
                <span className="text-slate-500">Status: </span>
                <span className="font-bold text-slate-900">{purchase.status}</span>
              </div>
            </div>
          </div>

          {/* Supplier & Delivery Meta */}
          <div className="grid grid-cols-2 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-5 text-xs">
            <div>
              <h3 className="font-bold text-slate-700 uppercase tracking-wider mb-1 text-[10px]">
                Supplier / Distributor Details:
              </h3>
              <p className="font-bold text-sm text-slate-900">{supplier?.name || 'N/A'}</p>
              <p className="text-slate-600">Contact: {supplier?.contactPerson || 'Representative'}</p>
              <p className="text-slate-600">Phone: {supplier?.phone || 'N/A'}</p>
              <p className="text-slate-600">Payment Terms: {supplier?.paymentTerms || 'Standard'}</p>
            </div>
            <div className="text-right">
              <h3 className="font-bold text-slate-700 uppercase tracking-wider mb-1 text-[10px]">
                Receiving & Invoice Info:
              </h3>
              <p className="text-slate-600">
                Supplier Invoice No:{' '}
                <span className="font-mono font-bold text-slate-900">{invoiceRef}</span>
              </p>
              <p className="text-slate-600">
                Receiving Officer:{' '}
                <span className="font-semibold text-slate-900">
                  {purchase.createdByUser?.fullName || 'Duty Pharmacist'}
                </span>
              </p>
              <p className="text-slate-600">
                Warehouse / Storage: <span className="font-semibold text-slate-900">Main Pharmacy Vault</span>
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="mb-5 overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-300">
              <thead className="bg-slate-100 text-slate-700 uppercase tracking-wider font-bold text-[10px] border-b border-slate-300">
                <tr>
                  <th className="p-2 border-r border-slate-300 w-8 text-center">#</th>
                  <th className="p-2 border-r border-slate-300">Medicine Description</th>
                  <th className="p-2 border-r border-slate-300">Batch No</th>
                  <th className="p-2 border-r border-slate-300">Expiry Date</th>
                  <th className="p-2 border-r border-slate-300 text-right">Billed Qty</th>
                  <th className="p-2 border-r border-slate-300 text-right">Free / Bonus</th>
                  <th className="p-2 border-r border-slate-300 text-right">Unit Cost ({ENV.DEFAULT_CURRENCY})</th>
                  <th className="p-2 text-right">Line Total ({ENV.DEFAULT_CURRENCY})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-4 text-center text-slate-400">
                      No line items recorded for this transaction.
                    </td>
                  </tr>
                ) : (
                  items.map((item: any, idx: number) => {
                    const billedQty = Number(item.receivedQuantity || item.orderedQuantity || 0);
                    const bonusQty = Number(item.bonusQuantity || 0);
                    const cost = Number(item.unitCost || 0);
                    const lineTot = Number(item.lineTotal || (billedQty * cost));

                    return (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <div className="font-bold text-slate-900">
                            {item.medicine?.name || `Medicine #${item.medicineId}`}
                          </div>
                          {item.medicine?.brandName && (
                            <div className="text-[10px] text-slate-500">
                              Brand: {item.medicine.brandName} | Strength: {item.medicine.strength || 'N/A'}
                            </div>
                          )}
                        </td>
                        <td className="p-2 border-r border-slate-200 font-mono text-slate-800 font-semibold">
                          {item.batchNumber || item.batch?.batchNumber || 'N/A'}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-slate-700 font-mono">
                          {item.expiryDate ? formatDate(item.expiryDate) : 'N/A'}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-slate-900">
                          {billedQty}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-right font-mono text-emerald-700 font-semibold">
                          {bonusQty > 0 ? `+${bonusQty}` : '-'}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-right font-mono text-slate-700">
                          {formatLKR(cost)}
                        </td>
                        <td className="p-2 text-right font-mono font-bold text-slate-900">
                          {formatLKR(lineTot)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Totals & Financial Breakdown */}
          <div className="flex justify-between items-start mb-8 text-xs">
            <div className="w-1/2 p-3 bg-slate-50 rounded border border-slate-200 text-[11px] text-slate-600 space-y-1">
              <p className="font-bold text-slate-800 uppercase text-[10px]">Quality & Storage Declaration:</p>
              <p>✔ Goods inspected for seal integrity, undamaged packaging, and correct batch labeling.</p>
              <p>✔ Cold chain goods received within required 2°C - 8°C temperature range.</p>
              <p>✔ Expiry verified &gt; 6 months per NMRA procurement protocols.</p>
            </div>

            <div className="w-5/12 space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Gross Subtotal:</span>
                <span className="font-mono font-semibold">{formatLKR(grossSubtotal || netTotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Purchase Discount:</span>
                  <span className="font-mono font-semibold">-{formatLKR(discount)}</span>
                </div>
              )}
              {tax > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax / SSCL:</span>
                  <span className="font-mono font-semibold">+{formatLKR(tax)}</span>
                </div>
              )}
              <div className="border-t-2 border-slate-900 pt-1.5 flex justify-between text-sm font-black text-slate-900">
                <span>NET TOTAL AMOUNT:</span>
                <span className="font-mono">{formatLKR(netTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 text-xs">
                <span>Amount Paid / Settled:</span>
                <span className="font-mono font-bold">{formatLKR(paid)}</span>
              </div>
              <div className="flex justify-between text-rose-600 text-xs font-bold border-t border-slate-200 pt-1">
                <span>Outstanding Payable Balance:</span>
                <span className="font-mono">{formatLKR(balanceDue)}</span>
              </div>
            </div>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-10 border-t border-slate-300 text-center text-xs text-slate-600">
            <div>
              <div className="border-b border-dashed border-slate-400 pb-8 mb-1"></div>
              <p className="font-bold text-slate-800">Prepared By</p>
              <p className="text-[10px] text-slate-400">Stores / Receiving Clerk</p>
            </div>
            <div>
              <div className="border-b border-dashed border-slate-400 pb-8 mb-1"></div>
              <p className="font-bold text-slate-800">Verified By</p>
              <p className="text-[10px] text-slate-400">Supervising Pharmacist</p>
            </div>
            <div>
              <div className="border-b border-dashed border-slate-400 pb-8 mb-1"></div>
              <p className="font-bold text-slate-800">Delivered By</p>
              <p className="text-[10px] text-slate-400">Supplier Rep / Driver Signature</p>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
