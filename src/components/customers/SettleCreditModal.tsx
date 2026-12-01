import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { formatLKR } from '../../utils/currency';
import { DollarSign, CreditCard, Banknote, Landmark, CheckCircle2 } from 'lucide-react';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';

interface SettleCreditModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: any;
  onSuccess: () => void;
}

export const SettleCreditModal: React.FC<SettleCreditModalProps> = ({
  isOpen,
  onClose,
  customer,
  onSuccess
}) => {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'BANK_TRANSFER'>('CASH');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const balance = Number(customer?.outstandingBalance || customer?.currentBalance || 0);

  useEffect(() => {
    if (customer) {
      setAmount(balance.toFixed(2));
      setReference('');
      setNotes('');
    }
  }, [customer, balance]);

  if (!customer) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payVal = parseFloat(amount);
    if (!payVal || payVal <= 0) {
      toast.warning('Please enter a valid positive payment amount');
      return;
    }

    if (payVal > balance + 0.01) {
      toast.warning(`Payment amount cannot exceed the customer's outstanding balance of ${formatLKR(balance)}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const combinedNotes = [
        reference ? `Ref: ${reference}` : null,
        notes ? notes : null
      ].filter(Boolean).join(' - ');

      await apiClient.post(`/customers/${customer.id}/settle-credit`, {
        amount: payVal,
        paymentMethod,
        notes: combinedNotes || undefined
      });

      toast.success(`Successfully settled ${formatLKR(payVal)} of credit for ${customer.name}!`);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to settle customer credit');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settle Customer Credit / Khata" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Customer Balance Summary Card */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">Customer:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{customer.name}</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">Phone:</span>
            <span className="font-mono text-slate-700 dark:text-slate-300">{customer.phone}</span>
          </div>
          <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between items-center">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Total Outstanding Credit:</span>
            <span className="text-lg font-black text-rose-600 font-mono">{formatLKR(balance)}</span>
          </div>
        </div>

        {/* Amount Input */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Payment Amount ({ENV.DEFAULT_CURRENCY}) *
            </label>
            <button
              type="button"
              onClick={() => setAmount(balance.toFixed(2))}
              className="text-[11px] text-emerald-600 font-bold hover:underline"
            >
              Pay Full Outstanding ({formatLKR(balance)})
            </button>
          </div>
          <Input
            type="number"
            step="0.01"
            min="0.01"
            max={balance}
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
              { id: 'CASH', label: 'Cash', icon: Banknote },
              { id: 'CARD', label: 'Card', icon: CreditCard },
              { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: Landmark }
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id as any)}
                  className={`py-2 px-3 text-xs rounded-xl font-bold border transition-all flex items-center justify-center gap-1.5 ${
                    paymentMethod === m.id
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reference / Notes */}
        <Input
          label="Receipt / Bank Slip Reference"
          placeholder="e.g. REC-84910 or Slip # 2049"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting} className="gap-2">
            <DollarSign className="w-4 h-4" />
            <span>{isSubmitting ? 'Recording Settlement...' : 'Confirm Settle Credit'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};

