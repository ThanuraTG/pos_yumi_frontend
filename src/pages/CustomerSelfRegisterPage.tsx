import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Phone,
  Calendar,
  User,
  MapPin,
  HeartPulse,
  ShieldCheck,
  MessageSquare,
  ArrowRight,
  RefreshCw,
  Home,
  Check,
  Building,
  UserPlus
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { SRI_LANKA_DISTRICTS, SRI_LANKA_LOCATIONS } from '../utils/sriLankaLocations';
import { formatLocalDate } from '../utils/date';
import { apiClient } from '../services/api.client';
import { useSettingsStore } from '../stores/useSettingsStore';
import { ENV } from '../config/env';

export const CustomerSelfRegisterPage: React.FC = () => {
  const { settings } = useSettingsStore();
  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME || `${ENV.APP_NAME} Healthcare`;
  const pharmacyAddress = settings.PHARMACY_ADDRESS || ENV.PHARMACY_ADDRESS;

  React.useEffect(() => {
    useSettingsStore.getState().loadSettings();
  }, []);

  // Form State
  const [name, setName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<string>('MALE');
  const [phone, setPhone] = useState('');

  // WhatsApp State
  const [hasWhatsapp, setHasWhatsapp] = useState<boolean>(true);
  const [isWhatsappSame, setIsWhatsappSame] = useState<boolean>(true);
  const [whatsappNumber, setWhatsappNumber] = useState('');

  // Address State
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');

  // Family / Emergency Contact
  const [familyMemberName, setFamilyMemberName] = useState('');
  const [familyMemberPhone, setFamilyMemberPhone] = useState('');
  const [familyConsent, setFamilyConsent] = useState(false);

  // Consents
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [medicineReminderConsent, setMedicineReminderConsent] = useState(true);

  // Honeypot anti-bot
  const [websiteHp, setWebsiteHp] = useState('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registeredCustomer, setRegisteredCustomer] = useState<any | null>(null);

  // Cities list derived from selected district
  const availableCities = useMemo(() => {
    if (!district) return [];
    return SRI_LANKA_LOCATIONS[district] || [];
  }, [district]);

  // Handle District Change
  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDistrict = e.target.value;
    setDistrict(newDistrict);
    setCity(''); // Reset dependent city when district changes
  };

  // Calculate age from birthday
  const calculatedAge = useMemo(() => {
    if (!birthday) return null;
    const bDate = new Date(birthday);
    if (isNaN(bDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - bDate.getFullYear();
    const m = today.getMonth() - bDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
      age--;
    }
    return Math.max(0, age);
  }, [birthday]);

  // Today's date string for date picker max
  const todayDateStr = useMemo(() => {
    return formatLocalDate(new Date());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Frontend Validations
    if (!name.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!birthday) {
      setErrorMessage('Please enter your date of birth.');
      return;
    }
    if (!gender) {
      setErrorMessage('Please select your gender.');
      return;
    }
    if (!phone.trim()) {
      setErrorMessage('Please enter your primary mobile phone number.');
      return;
    }

    if (hasWhatsapp && !isWhatsappSame && !whatsappNumber.trim()) {
      setErrorMessage('Please enter your WhatsApp phone number, or select "Yes, same as phone".');
      return;
    }

    if (!address.trim()) {
      setErrorMessage('Please enter your residential address.');
      return;
    }
    if (!district) {
      setErrorMessage('Please select your residential District.');
      return;
    }
    if (!city) {
      setErrorMessage('Please select your City / Town.');
      return;
    }

    // Family contact pairing validation
    const hasFamName = Boolean(familyMemberName.trim());
    const hasFamPhone = Boolean(familyMemberPhone.trim());
    if (hasFamName || hasFamPhone) {
      if (!hasFamName || !hasFamPhone) {
        setErrorMessage('Both Family Member Name and Phone Number must be provided together.');
        return;
      }
      if (!familyConsent) {
        setErrorMessage('Please acknowledge the consent statement for family emergency contact details.');
        return;
      }
    }

    if (!privacyConsent) {
      setErrorMessage('You must agree to the Privacy Policy to complete registration.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        name: name.trim(),
        birthday,
        gender,
        phone: phone.trim(),
        hasWhatsapp,
        whatsappNumber: hasWhatsapp
          ? isWhatsappSame
            ? phone.trim()
            : whatsappNumber.trim()
          : undefined,
        address: address.trim(),
        district,
        city,
        familyMemberName: familyMemberName.trim() || undefined,
        familyMemberPhone: familyMemberPhone.trim() || undefined,
        privacyConsent,
        whatsappConsent,
        medicineReminderConsent,
        website_hp: websiteHp || undefined
      };

      const res: any = await apiClient.post('/customers/self-register', payload);

      if (res && res.customer) {
        setRegisteredCustomer(res.customer);
      } else if (res && res.data && res.data.customer) {
        setRegisteredCustomer(res.data.customer);
      } else {
        setRegisteredCustomer({
          customerCode: res?.customerCode || 'PENDING',
          name,
          phone,
          status: 'ACTIVE',
          district,
          city
        });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Registration could not be completed. Please check your information and try again.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForNew = () => {
    setName('');
    setBirthday('');
    setGender('MALE');
    setPhone('');
    setHasWhatsapp(true);
    setIsWhatsappSame(true);
    setWhatsappNumber('');
    setAddress('');
    setDistrict('');
    setCity('');
    setFamilyMemberName('');
    setFamilyMemberPhone('');
    setFamilyConsent(false);
    setPrivacyConsent(false);
    setRegisteredCustomer(null);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8">
      {/* Container */}
      <div className="max-w-xl w-full mx-auto space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 shadow-lg shadow-emerald-600/15 mb-1">
            <BrandLogo className="w-full h-full" alt={pharmacyName} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {pharmacyName}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {ENV.APP_SUBTITLE} • {pharmacyAddress}
          </p>
        </div>

        {/* ----------------- SUCCESS VIEW ----------------- */}
        {registeredCustomer ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6 text-center animate-fadeIn">
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Registration Successful!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Welcome to Our Pharmacy. Your customer account is active and ready for counter dispensing.
              </p>
            </div>

            {/* Official Member ID Card */}
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-5 rounded-2xl shadow-lg space-y-4 text-left relative overflow-hidden">
              <div className="absolute right-[-16px] top-[-16px] opacity-15">
                <BrandLogo className="w-32 h-32" alt={pharmacyName} />
              </div>
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] tracking-wider uppercase font-semibold text-emerald-200">
                    {pharmacyName} Member ID
                  </span>
                  <h3 className="text-2xl font-mono font-bold tracking-wider mt-0.5">
                    {registeredCustomer.customerCode || 'CUS-0001'}
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm">
                  {registeredCustomer.status || 'ACTIVE'}
                </span>
              </div>

              <div className="pt-2 border-t border-emerald-500/40 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-emerald-200 text-[10px]">Customer Name</span>
                  <p className="font-semibold truncate">{registeredCustomer.name || name}</p>
                </div>
                <div>
                  <span className="text-emerald-200 text-[10px]">Phone Number</span>
                  <p className="font-semibold font-mono">{registeredCustomer.phone || phone}</p>
                </div>
                <div>
                  <span className="text-emerald-200 text-[10px]">District / City</span>
                  <p className="font-semibold truncate">
                    {registeredCustomer.city || city}, {registeredCustomer.district || district}
                  </p>
                </div>
                <div>
                  <span className="text-emerald-200 text-[10px]">Admin Approval</span>
                  <p className="font-semibold text-emerald-100 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Instant (None Req.)
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Show your <strong>Customer ID ({registeredCustomer.customerCode})</strong> or mobile number at the pharmacy counter to link your prescriptions, receive digital receipts via WhatsApp, and collect loyalty benefits.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleResetForNew}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" /> Register Another Member
              </button>
              <button
                onClick={() => window.print()}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-md shadow-emerald-600/20"
              >
                Print / Save Membership Card
              </button>
            </div>
          </div>
        ) : (
          /* ----------------- REGISTRATION FORM ----------------- */
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6"
          >
            {/* Title & Banner */}
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
                <HeartPulse className="w-3.5 h-3.5" /> Self-Service Portal
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Customer & Patient Self-Registration
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Scan & register automatically for quick counter dispensing and dosage reminders.
              </p>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
              </div>
            )}

            {/* Honeypot field (hidden from legitimate users) */}
            <div style={{ display: 'none' }} aria-hidden="true">
              <input
                type="text"
                name="website_hp"
                value={websiteHp}
                onChange={(e) => setWebsiteHp(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            {/* SECTION A: PERSONAL INFORMATION */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-600" /> 1. Personal Information
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kasun Chamara Perera"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Birthday <span className="text-rose-500">*</span>
                    </label>
                    {calculatedAge !== null && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {calculatedAge} Years Old
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    required
                    max={todayDateStr}
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Mobile Phone Number <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <span className="text-xs font-bold text-slate-400 font-mono">{ENV.DEFAULT_COUNTRY_FLAG} {ENV.DEFAULT_DIALING_CODE}</span>
                  </div>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="77 123 4567"
                    className="w-full pl-20 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Enter with or without leading 0 (e.g. 0771234567 or 771234567)
                </p>
              </div>
            </div>

            {/* SECTION B: WHATSAPP INFORMATION */}
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" /> 2. WhatsApp Information
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Do you use WhatsApp? <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setHasWhatsapp(true)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                      hasWhatsapp
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    ✓ Yes, I use WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasWhatsapp(false)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                      !hasWhatsapp
                        ? 'bg-slate-100 dark:bg-slate-800 border-slate-400 text-slate-800 dark:text-slate-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    No, I do not use WhatsApp
                  </button>
                </div>
              </div>

              {hasWhatsapp && (
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/60 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Is your WhatsApp number the same as your primary mobile number?
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setIsWhatsappSame(true)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                          isWhatsappSame
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Yes, Same Number
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsWhatsappSame(false)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                          !isWhatsappSame
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        No, Different Number
                      </button>
                    </div>
                  </div>

                  {!isWhatsappSame && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Different WhatsApp Phone Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <span className="text-xs font-bold text-slate-400 font-mono">{ENV.DEFAULT_COUNTRY_FLAG} {ENV.DEFAULT_DIALING_CODE}</span>
                        </div>
                        <input
                          type="tel"
                          required={!isWhatsappSame}
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          placeholder="71 987 6543"
                          className="w-full pl-20 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SECTION C: ADDRESS INFORMATION */}
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600" /> 3. Address Information
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Residential Address <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address, house/apartment number..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    District <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={district}
                    onChange={handleDistrictChange}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium"
                  >
                    <option value="">-- Select District (25) --</option>
                    {SRI_LANKA_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    City / Town <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    disabled={!district}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                  >
                    <option value="">
                      {!district ? 'Select a district first' : '-- Select City / Town --'}
                    </option>
                    {availableCities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* SECTION D: FAMILY / EMERGENCY CONTACT (OPTIONAL) */}
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> 4. Family / Emergency Contact
                  <span className="text-[10px] text-slate-400 font-normal lowercase">(optional)</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Provide another family member or caregiver contact in case of clinical emergency.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Family Member Full Name
                  </label>
                  <input
                    type="text"
                    value={familyMemberName}
                    onChange={(e) => setFamilyMemberName(e.target.value)}
                    placeholder="e.g. Nimalka Perera (Spouse)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Family Member Phone Number
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <span className="text-xs font-bold text-slate-400 font-mono">{ENV.DEFAULT_COUNTRY_FLAG} {ENV.DEFAULT_DIALING_CODE}</span>
                    </div>
                    <input
                      type="tel"
                      value={familyMemberPhone}
                      onChange={(e) => setFamilyMemberPhone(e.target.value)}
                      placeholder="77 234 5678"
                      className="w-full pl-20 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {(familyMemberName.trim() || familyMemberPhone.trim()) && (
                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={familyConsent}
                    onChange={(e) => setFamilyConsent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>
                    I confirm that I have the consent of this family member to provide their contact information to the pharmacy for emergency communication.
                  </span>
                </label>
              )}
            </div>

            {/* SECTION E: PRIVACY & HEALTHCARE CONSENTS */}
            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 5. Privacy & Consents
              </h3>

              {/* Mandatory Checkbox */}
              <label className="flex items-start gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80">
                <input
                  type="checkbox"
                  required
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="leading-relaxed">
                  <span className="text-rose-500 font-bold">*</span> I agree to the Pharmacy's Privacy Policy and consent to the collection and storage of my registration information under Sri Lanka Personal Data Protection Act (PDPA) No. 9 of 2022 for customer & dispensing management purposes.
                </span>
              </label>

              {/* Optional WhatsApp Notification Consent */}
              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer px-3 py-1">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  I consent to receive electronic receipts, invoices, and dispensing confirmations via WhatsApp.
                </span>
              </label>

              {/* Optional Medicine Reminder Consent */}
              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer px-3 py-1">
                <input
                  type="checkbox"
                  checked={medicineReminderConsent}
                  onChange={(e) => setMedicineReminderConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  I consent to receive automated medicine schedule alerts and chronic prescription refill reminders.
                </span>
              </label>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Submitting Registration...
                  </>
                ) : (
                  <>
                    Complete Instant Registration <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-slate-400 pt-2">
          &copy; {new Date().getFullYear()} {pharmacyName}. Secure Healthcare Registration.
        </div>
      </div>
    </div>
  );
};
