import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { apiClient } from '../../services/api.client';
import { HeartPulse, ShieldAlert, UserPlus } from 'lucide-react';
import { toast } from '../../stores/useToastStore';

interface AddPatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: any[];
  preselectedCustomerId?: string;
  onSuccess: () => void;
}

const COMMON_ALLERGIES = ['Penicillin', 'Sulfa Drugs', 'Aspirin', 'NSAIDs', 'Amoxicillin', 'Cephalosporins', 'Codeine'];
const COMMON_CONDITIONS = ['Hypertension', 'Type 2 Diabetes', 'Asthma', 'Hyperlipidemia', 'Cardiovascular Disease'];

export const AddPatientModal: React.FC<AddPatientModalProps> = ({
  isOpen,
  onClose,
  customers,
  preselectedCustomerId,
  onSuccess
}) => {
  const [customerId, setCustomerId] = useState(preselectedCustomerId || '');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');
  const [knownAllergies, setKnownAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (preselectedCustomerId) {
      setCustomerId(preselectedCustomerId);
    }
  }, [preselectedCustomerId]);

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
    if (!knownAllergies) {
      setKnownAllergies(allergy);
    } else if (!knownAllergies.toLowerCase().includes(allergy.toLowerCase())) {
      setKnownAllergies(`${knownAllergies}, ${allergy}`);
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
    const targetCustId = customerId || preselectedCustomerId;
    if (!targetCustId) {
      toast.warning('Please select a parent Customer account.');
      return;
    }
    if (!fullName.trim()) {
      toast.warning('Patient Full Name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      let combined = chronicConditions.trim();
      if (medicalNotes.trim()) {
        combined = combined ? `${combined} | Notes: ${medicalNotes.trim()}` : `Notes: ${medicalNotes.trim()}`;
      }

      await apiClient.post(`/customers/${targetCustId}/patients`, {
        fullName: fullName.trim(),
        age: age ? parseInt(age, 10) : undefined,
        dob: dob || undefined,
        gender,
        knownAllergies: knownAllergies.trim() || undefined,
        chronicConditions: combined || undefined
      });

      toast.success(`Patient "${fullName}" registered under customer profile!`);
      onSuccess();
      onClose();
      // Reset
      setCustomerId('');
      setFullName('');
      setDob('');
      setAge('');
      setGender('MALE');
      setKnownAllergies('');
      setChronicConditions('');
      setMedicalNotes('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to add patient');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Patient / Family Member" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Parent Customer Account */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Primary Customer / Household Account *
          </label>
          <select
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            disabled={!!preselectedCustomerId}
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 font-medium"
          >
            <option value="">-- Select Customer Account --</option>
            {customers.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </div>

        {/* Patient Name */}
        <Input
          label="Patient Full Name *"
          required
          placeholder="e.g. Nimalka Perera (Spouse / Child)"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoFocus
        />

        {/* Demographics */}
        <div className="grid grid-cols-3 gap-3">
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
            placeholder="e.g. 12"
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

        {/* Allergies */}
        <div className="p-3 bg-rose-50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/50 space-y-2">
          <label className="block text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Known Drug Allergies</span>
          </label>
          <Input
            placeholder="e.g. Penicillin, Aspirin"
            value={knownAllergies}
            onChange={(e) => setKnownAllergies(e.target.value)}
          />
          <div className="flex flex-wrap gap-1 mt-1">
            {COMMON_ALLERGIES.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => handleAddAllergyPill(a)}
                className="px-2 py-0.5 text-[10px] bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-800 rounded-full text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                +{a}
              </button>
            ))}
          </div>
        </div>

        {/* Chronic Conditions */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Chronic Medical Conditions
          </label>
          <Input
            placeholder="e.g. Asthma, Eczema"
            value={chronicConditions}
            onChange={(e) => setChronicConditions(e.target.value)}
          />
          <div className="flex flex-wrap gap-1 mt-1.5">
            {COMMON_CONDITIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleAddConditionPill(c)}
                className="px-2 py-0.5 text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-full text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              >
                +{c}
              </button>
            ))}
          </div>
        </div>

        {/* Medical Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Patient Medical Notes
          </label>
          <textarea
            rows={2}
            value={medicalNotes}
            onChange={(e) => setMedicalNotes(e.target.value)}
            placeholder="e.g. Pediatric patient; liquid suspension dosage preferred."
            className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting} className="gap-2">
            <UserPlus className="w-4 h-4" />
            <span>{isSubmitting ? 'Adding Patient...' : 'Add Patient Profile'}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
};

