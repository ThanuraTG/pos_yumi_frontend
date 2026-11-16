/**
 * Environment Configuration Helper
 * Loads and provides strongly-typed configuration from import.meta.env
 * with robust, production-grade fallback defaults.
 */

const getEnvString = (key: string, defaultValue: string): string => {
  const val = (import.meta.env as Record<string, any>)[key];
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  return defaultValue;
};

const getEnvNumber = (key: string, defaultValue: number): number => {
  const val = (import.meta.env as Record<string, any>)[key];
  if (val !== undefined && val !== null && !isNaN(Number(val))) {
    return Number(val);
  }
  return defaultValue;
};

const getEnvBoolean = (key: string, defaultValue: boolean): boolean => {
  const val = (import.meta.env as Record<string, any>)[key];
  if (typeof val === 'string') {
    return val.toLowerCase() === 'true' || val === '1';
  }
  if (typeof val === 'boolean') {
    return val;
  }
  return defaultValue;
};

const getEnvNumberArray = (key: string, defaultValue: number[]): number[] => {
  const val = (import.meta.env as Record<string, any>)[key];
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = val.split(',').map((s) => parseFloat(s.trim())).filter((n) => !isNaN(n));
    if (parsed.length > 0) return parsed;
  }
  return defaultValue;
};

export const ENV = {
  // Server & API
  API_BASE_URL: getEnvString('VITE_API_BASE_URL', '/api/v1'),
  BACKEND_URL: getEnvString('VITE_BACKEND_URL', 'http://localhost:5000'),
  PORT: getEnvNumber('VITE_PORT', 5173),

  // Application Details
  APP_NAME: getEnvString('VITE_APP_NAME', 'PharmaSys'),
  APP_TITLE: getEnvString('VITE_APP_TITLE', 'PharmaSys - Modern Pharmacy POS & Management System'),
  APP_SUBTITLE: getEnvString('VITE_APP_SUBTITLE', 'Retail Pharmacy Point of Sale & Management System'),
  APP_EDITION: getEnvString('VITE_APP_EDITION', 'Retail LKR Edition'),
  APP_URL: getEnvString('VITE_APP_URL', typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'),
  PUBLIC_CUSTOMER_REGISTER_URL: getEnvString(
    'VITE_PUBLIC_CUSTOMER_REGISTER_URL',
    typeof window !== 'undefined' ? `${window.location.origin}/customer/register` : 'https://pharmasys.lk/customer/register'
  ),

  // Currency & Localization
  DEFAULT_CURRENCY: getEnvString('VITE_DEFAULT_CURRENCY', 'LKR'),
  CURRENCY_NAME: getEnvString('VITE_CURRENCY_NAME', 'Sri Lanka Rupee'),
  CURRENCY_SYMBOL: getEnvString('VITE_CURRENCY_SYMBOL', 'Rs. '),
  CURRENCY_LOCALE: getEnvString('VITE_CURRENCY_LOCALE', 'en-LK'),
  DEFAULT_TIMEZONE: getEnvString('VITE_DEFAULT_TIMEZONE', 'Asia/Colombo'),
  DATE_LOCALE: getEnvString('VITE_DATE_LOCALE', 'en-GB'),
  DEFAULT_DIALING_CODE: getEnvString('VITE_DEFAULT_DIALING_CODE', '+94'),
  DEFAULT_COUNTRY_FLAG: getEnvString('VITE_DEFAULT_COUNTRY_FLAG', '🇱🇰'),

  // POS Business Rules & Presets
  MANAGER_PIN_REFUND_THRESHOLD: getEnvNumber('VITE_MANAGER_PIN_REFUND_THRESHOLD', 1000),
  TAX_RATES: getEnvNumberArray('VITE_TAX_RATES', [0, 2.5, 18]),
  QUICK_CASH_AMOUNTS: getEnvNumberArray('VITE_QUICK_CASH_AMOUNTS', [100, 500, 1000, 5000]),

  // React Query Caching
  QUERY_RETRY_COUNT: getEnvNumber('VITE_QUERY_RETRY_COUNT', 1),
  QUERY_STALE_TIME_MS: getEnvNumber('VITE_QUERY_STALE_TIME_MS', 30000),

  // Pharmacy / Store Branding & Details
  PHARMACY_NAME: getEnvString('VITE_PHARMACY_NAME', 'PharmaSys Retail Pharmacy'),
  PHARMACY_ADDRESS: getEnvString('VITE_PHARMACY_ADDRESS', '124 Galle Road, Colombo 03, Sri Lanka'),
  PHARMACY_PHONE: getEnvString('VITE_PHARMACY_PHONE', '+94 11 234 5678'),
  PHARMACY_EMAIL: getEnvString('VITE_PHARMACY_EMAIL', 'sales@pharmasys.lk'),
  PHARMACY_DISPENSARY_EMAIL: getEnvString('VITE_PHARMACY_DISPENSARY_EMAIL', 'dispensary@pharmasys.lk'),
  PHARMACY_SLMC_REG: getEnvString('VITE_PHARMACY_SLMC_REG', 'PH-2024-8891'),
  PHARMACY_TAX_NO: getEnvString('VITE_PHARMACY_TAX_NO', '409123847-7000'),
  DEFAULT_TERMINAL_ID: getEnvString('VITE_DEFAULT_TERMINAL_ID', 'POS-01'),
  DEFAULT_RECEIPT_WIDTH: getEnvString('VITE_DEFAULT_RECEIPT_WIDTH', '80mm'),

  // Offline Engine
  OFFLINE_DB_NAME: getEnvString('VITE_OFFLINE_DB_NAME', 'PharmaSys_OfflineDB'),
  OFFLINE_SYNC_INTERVAL_MS: getEnvNumber('VITE_OFFLINE_SYNC_INTERVAL_MS', 30000),

  // Authentication & Demo Defaults
  DEFAULT_ADMIN_EMAIL: getEnvString('VITE_DEFAULT_ADMIN_EMAIL', 'admin@pharmasys.lk'),
  DEFAULT_AVATAR_URL: getEnvString(
    'VITE_DEFAULT_AVATAR_URL',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=128'
  ),
  ENABLE_DEMO_CREDENTIALS: getEnvBoolean('VITE_ENABLE_DEMO_CREDENTIALS', true),
  DEMO_ADMIN_USERNAME: getEnvString('VITE_DEMO_ADMIN_USERNAME', 'admin'),
  DEMO_ADMIN_PASSWORD: getEnvString('VITE_DEMO_ADMIN_PASSWORD', 'Admin@123456'),

  // WhatsApp Defaults
  WHATSAPP_API_URL: getEnvString('VITE_WHATSAPP_API_URL', 'https://graph.facebook.com/v19.0'),
  WHATSAPP_WEBHOOK_URL: getEnvString(
    'VITE_WHATSAPP_WEBHOOK_URL',
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/v1/notifications/whatsapp/webhook`
      : 'https://api.pharmasys.lk/api/v1/notifications/whatsapp/webhook'
  ),
  WHATSAPP_PHONE_NUMBER_ID: getEnvString('VITE_WHATSAPP_PHONE_NUMBER_ID', '102938475610293'),
  WHATSAPP_WABA_ID: getEnvString('VITE_WHATSAPP_WABA_ID', '394820194820192'),
  WHATSAPP_RATE_LIMIT_PER_SEC: getEnvNumber('VITE_WHATSAPP_RATE_LIMIT_PER_SEC', 10),
  DEMO_WHATSAPP_PHONE: getEnvString('VITE_DEMO_WHATSAPP_PHONE', '+94771234567'),
  META_TEMPLATES_URL: getEnvString('VITE_META_TEMPLATES_URL', 'https://business.facebook.com/wa/manage/message-templates')
};
