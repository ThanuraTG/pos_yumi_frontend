import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { DollarSign, CreditCard, Building2, CheckCircle2 } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';

interface PurchasePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchase: any;
  onSuccess: () => void;
}

export const PurchasePaymentModal: React.FC<PurchasePaymentModalProps> = ({
  isOpen,
  onClose,
  purchase,
  onSuccess
}) => {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'BANK_TRANSFER' | 'CHEQUE' | 'CASH'>('BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalAmount = Number(purchase?.totalAmount || 0);
  const amountPaid = Number(purchase?.amountPaid || 0);
  const balanceDue = Math.max(0, totalAmount - amountPaid);

  useEffect(() => {
    if (purchase) {
      setAmount(balanceDue.toFixed(2));
      setPaymentReference('');
    }
  }, [purchase, balanceDue]);

  if (!purchase) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payVal = parseFloat(amount);
    if (!payVal || payVal <= 0) {
      toast.warning('Please enter a valid positive payment amount');
      return;
    }
    if (payVal > balanceDue + 0.01) {
      toast.warning(`Payment amount cannot exceed the remaining invoice balance of ${formatLKR(balanceDue)}`);
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.post(`/purchases/${purchase.id}/payments`, {
        amount: payVal,
        paymentMethod,
        paymentReference: paymentReference || undefined
      });

      toast.success(`Payment of ${formatLKR(payVal)} recorded successfully!`);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to record invoice payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settle Purchase Invoice Payment" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Invoice Summary Card */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">GRN Number:</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
              {purchase.purchaseNumber}
            </span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">Supplier:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {purchase.supplier?.name}
            </span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">Supplier Invoice No:</span>
            <span className="font-mono text-slate-600 dark:text-slate-400">
              {purchase.supplierInvoiceNo || purchase.invoiceReference || 'N/A'}
            </span>
          </div>
          <div className="border-t border-slate-200 dark:border-slate-700 pt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold">Total Invoice</p>
              <p className="font-mono font-bold text-slate-700 dark:text-slate-300">
                {formatLKR(totalAmount)}
              </p>
            </div>
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold">Paid So Far</p>
              <p className="font-mono font-bold text-emerald-600">
                {formatLKR(amountPaid)}
              </p>
            </div>
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold">Balance Due</p>
              <p className="font-mono font-bold text-rose-600">
                {formatLKR(balanceDue)}
              </p>
            </div>
          </div>
        </div>

        {/* Payment Input */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Payment Amount ({ENV.DEFAULT_CURRENCY}) *
            </label>
            <button
              type="button"
              onClick={() => setAmount(balanceDue.toFixed(2))}
              className="text-[11px] text-emerald-600 font-bold hover:underline"
            >
              Pay Full Balance ({formatLKR(balanceDue)})
            </button>
          </div>
          <Input
            type="number"
            step="0.01"
            min="0.01"
            max={balanceDue}
            required
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        {/* Payment Method */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Payment Method *
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'BANK_TRANSFER', label: 'Bank Transfer' },
              { id: 'CHEQUE', label: 'Cheque' },
              { id: 'CASH', label: 'Cash' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id as any)}
                className={`py-2 px-3 text-xs rounded-xl font-bold border transition-all ${
                  paymentMethod === m.id
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reference / Cheque No */}
        <Input
          label={
            paymentMethod === 'CHEQUE'
              ? 'Cheque Number & Due Date *'
              : paymentMethod === 'BANK_TRANSFER'
              ? 'Bank Reference / Slip No *'
              : 'Receipt / Reference No'
          }
          placeholder={
            paymentMethod === 'CHEQUE'
              ? 'e.g. CHQ-901844 (Due: 2026-12-01)'
              : 'e.g. BOC-TX-884920'
          }
          value={paymentReference}
          onChange={(e) => setPaymentReference(e.target.value)}
        />

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting} className="gap-2">
            <DollarSign className="w-4 h-4" />
            <span>{isSubmitting ? 'Recording Payment...' : 'Record Payment'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};
