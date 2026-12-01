import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { toast } from '../../stores/useToastStore';
import { ENV } from '../../config/env';
import { UserPlus, ShieldAlert, HeartPulse, Sparkles, MessageSquare, AlertCircle } from 'lucide-react';

interface RegisterCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const COMMON_ALLERGIES = ['Penicillin', 'Sulfa Drugs', 'Aspirin', 'NSAIDs', 'Amoxicillin', 'Cephalosporins', 'Codeine'];
const COMMON_CONDITIONS = ['Hypertension', 'Type 2 Diabetes', 'Asthma', 'Hyperlipidemia', 'Chronic Kidney Disease', 'Cardiovascular Disease'];

export const RegisterCustomerModal: React.FC<RegisterCustomerModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  // Customer details
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState('0');
  const [discountTier, setDiscountTier] = useState('0');

  // Patient details
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-calculate age from DOB
  const handleDobChange = (dobValue: string) => {
    setDob(dobValue);
    if (!dobValue) return;
    const birthDate = new Date(dobValue);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }
    if (calculatedAge >= 0) {
      setAge(calculatedAge.toString());
    }
  };

  const handleAddAllergyPill = (allergy: string) => {
    if (!allergies) {
      setAllergies(allergy);
    } else if (!allergies.toLowerCase().includes(allergy.toLowerCase())) {
      setAllergies(`${allergies}, ${allergy}`);
    }
  };

  const handleAddConditionPill = (cond: string) => {
    if (!chronicConditions) {
      setChronicConditions(cond);
    } else if (!chronicConditions.toLowerCase().includes(cond.toLowerCase())) {
      setChronicConditions(`${chronicConditions}, ${cond}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast.warning('Customer Name and Mobile Phone are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Build combined notes if medicalNotes provided
      let combinedConditions = chronicConditions.trim();
      if (medicalNotes.trim()) {
        combinedConditions = combinedConditions
          ? `${combinedConditions} | Notes: ${medicalNotes.trim()}`
          : `Notes: ${medicalNotes.trim()}`;
      }

      await apiClient.post('/customers', {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        creditLimit: parseFloat(creditLimit) || 0,
        discountTier: parseFloat(discountTier) || 0,
        birthday: dob ? dob : undefined,
        dob: dob ? dob : undefined,
        whatsappConsent,
        allergies: allergies.trim() || undefined,
        chronicConditions: combinedConditions || undefined,
        age: age ? parseInt(age, 10) : undefined,
        gender
      });

      toast.success(`Customer & Patient "${name}" registered successfully!`);
      onSuccess();
      onClose();
      // Reset fields
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setCreditLimit('0');
      setDiscountTier('0');
      setDob('');
      setAge('');
      setGender('MALE');
      setAllergies('');
      setChronicConditions('');
      setMedicalNotes('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to register customer/patient');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Customer & Patient Registration" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Section 1: Customer Personal & Contact Details */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-emerald-600" />
            1. Personal & Contact Information
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name *"
              required
              placeholder="e.g. Priyantha Perera"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <Input
              label="Mobile Phone (07XXXXXXXX) *"
              required
              placeholder="e.g. 0771234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Email Address"
              type="email"
              placeholder="priyantha@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Address / City"
              placeholder="e.g. 45/2 Kandy Road, Kiribathgoda"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
        </div>

        {/* Section 2: Patient Demographics */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-3 border border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            2. Demographics & Gender
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Date of Birth"
              type="date"
              value={dob}
              onChange={(e) => handleDobChange(e.target.value)}
            />

            <Input
              label="Age (Years)"
              type="number"
              min="0"
              max="130"
              placeholder="e.g. 45"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gender *
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as any)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Clinical Allergies & Medical Notes */}
        <div className="p-3.5 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl space-y-3 border border-rose-200 dark:border-rose-900/50">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              3. Clinical Safety & Allergy Alert
            </h4>
            <span className="text-[10px] text-rose-600 font-semibold">Important for POS Dispensing Alerts</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Known Drug Allergies
            </label>
            <Input
              placeholder="e.g. Penicillin, Aspirin, Sulfa drugs"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
            />
            {/* Quick Allergies Pills */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className="text-[10px] text-slate-400 self-center">Quick Select:</span>
              {COMMON_ALLERGIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleAddAllergyPill(item)}
                  className="px-2 py-0.5 text-[10px] font-medium bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-800 rounded-full text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition-colors"
                >
                  +{item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Chronic Medical Conditions
            </label>
            <Input
              placeholder="e.g. Hypertension, Type 2 Diabetes, Asthma"
              value={chronicConditions}
              onChange={(e) => setChronicConditions(e.target.value)}
            />
            {/* Quick Conditions Pills */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className="text-[10px] text-slate-400 self-center">Quick Select:</span>
              {COMMON_CONDITIONS.map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => handleAddConditionPill(cond)}
                  className="px-2 py-0.5 text-[10px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-full text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition-colors"
                >
                  +{cond}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Patient Medical Notes & Pharmacist Instructions
            </label>
            <textarea
              rows={2}
              value={medicalNotes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              placeholder="e.g. Patient requires enteric-coated tablets due to gastric sensitivity. Routine blood glucose check advised."
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Section 4: Credit Limit, Discounts & WhatsApp */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Customer Discount Tier
            </label>
            <select
              value={discountTier}
              onChange={(e) => setDiscountTier(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
            >
              <option value="0">Standard Retail (0% Discount)</option>
              <option value="3">Chronic Patient Care (3% Discount)</option>
              <option value="5">Senior Citizen (5% Discount)</option>
              <option value="7">VIP Member (7% Discount)</option>
              <option value="10">Pharmacy Staff & Family (10% Discount)</option>
            </select>
          </div>

          <Input
            label={`Credit Limit (${ENV.DEFAULT_CURRENCY})`}
            type="number"
            min="0"
            placeholder="0.00"
            value={creditLimit}
            onChange={(e) => setCreditLimit(e.target.value)}
          />
        </div>

        {/* WhatsApp Notification Consent */}
        <div className="flex items-start gap-3 p-3 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
          <input
            type="checkbox"
            id="reg-whatsapp-consent"
            checked={whatsappConsent}
            onChange={(e) => setWhatsappConsent(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
          />
          <label htmlFor="reg-whatsapp-consent" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <span className="font-bold text-emerald-700 dark:text-emerald-400">
              WhatsApp Refill & Dosage Reminders:
            </span>{' '}
            Customer has consented to receive refill alerts, medicine dosage reminders, and e-receipts via WhatsApp.
          </label>
        </div>

        {/* Form Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting} className="gap-2">
            <UserPlus className="w-4 h-4" />
            <span>{isSubmitting ? 'Registering...' : 'Register Customer & Patient'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};

