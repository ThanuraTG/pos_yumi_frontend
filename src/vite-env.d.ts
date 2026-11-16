/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PORT?: string;
  readonly VITE_BACKEND_URL?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_APP_TITLE?: string;
  readonly VITE_APP_SUBTITLE?: string;
  readonly VITE_APP_EDITION?: string;
  readonly VITE_APP_URL?: string;
  readonly VITE_PUBLIC_CUSTOMER_REGISTER_URL?: string;
  readonly VITE_DEFAULT_CURRENCY?: string;
  readonly VITE_CURRENCY_NAME?: string;
  readonly VITE_CURRENCY_SYMBOL?: string;
  readonly VITE_CURRENCY_LOCALE?: string;
  readonly VITE_DEFAULT_TIMEZONE?: string;
  readonly VITE_DATE_LOCALE?: string;
  readonly VITE_DEFAULT_DIALING_CODE?: string;
  readonly VITE_DEFAULT_COUNTRY_FLAG?: string;
  readonly VITE_MANAGER_PIN_REFUND_THRESHOLD?: string;
  readonly VITE_TAX_RATES?: string;
  readonly VITE_QUICK_CASH_AMOUNTS?: string;
  readonly VITE_QUERY_RETRY_COUNT?: string;
  readonly VITE_QUERY_STALE_TIME_MS?: string;
  readonly VITE_PHARMACY_NAME?: string;
  readonly VITE_PHARMACY_ADDRESS?: string;
  readonly VITE_PHARMACY_PHONE?: string;
  readonly VITE_PHARMACY_EMAIL?: string;
  readonly VITE_PHARMACY_DISPENSARY_EMAIL?: string;
  readonly VITE_PHARMACY_SLMC_REG?: string;
  readonly VITE_PHARMACY_TAX_NO?: string;
  readonly VITE_DEFAULT_TERMINAL_ID?: string;
  readonly VITE_DEFAULT_RECEIPT_WIDTH?: string;
  readonly VITE_OFFLINE_DB_NAME?: string;
  readonly VITE_OFFLINE_SYNC_INTERVAL_MS?: string;
  readonly VITE_DEFAULT_ADMIN_EMAIL?: string;
  readonly VITE_DEFAULT_AVATAR_URL?: string;
  readonly VITE_ENABLE_DEMO_CREDENTIALS?: string;
  readonly VITE_DEMO_ADMIN_USERNAME?: string;
  readonly VITE_DEMO_ADMIN_PASSWORD?: string;
  readonly VITE_WHATSAPP_API_URL?: string;
  readonly VITE_WHATSAPP_WEBHOOK_URL?: string;
  readonly VITE_WHATSAPP_PHONE_NUMBER_ID?: string;
  readonly VITE_WHATSAPP_WABA_ID?: string;
  readonly VITE_WHATSAPP_RATE_LIMIT_PER_SEC?: string;
  readonly VITE_DEMO_WHATSAPP_PHONE?: string;
  readonly VITE_META_TEMPLATES_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
