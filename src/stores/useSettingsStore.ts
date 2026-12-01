import { create } from 'zustand';
import { ENV } from '../config/env';
import { apiClient } from '../services/api.client';

interface SettingsStore {
  settings: Record<string, string>;
  isLoading: boolean;
  loadSettings: () => Promise<void>;
  updateSettings: (newSettings: Record<string, string>) => void;
  getSetting: (key: string, fallback?: string) => string;
}

const getStoredSettings = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem('pharmacy_settings');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to parse cached pharmacy_settings', e);
  }
  return {
    PHARMACY_NAME: ENV.PHARMACY_NAME,
    PHARMACY_ADDRESS: ENV.PHARMACY_ADDRESS,
    PHARMACY_PHONE: ENV.PHARMACY_PHONE,
    PHARMACY_EMAIL: ENV.PHARMACY_EMAIL,
    PHARMACY_SLMC_NO: ENV.PHARMACY_SLMC_REG,
    PHARMACY_SLMC_REG: ENV.PHARMACY_SLMC_REG,
    TAX_IDENTIFICATION_NO: ENV.PHARMACY_TAX_NO,
    PHARMACY_TAX_NO: ENV.PHARMACY_TAX_NO,
    RECEIPT_HEADER_BANNER: 'Trust in Care & Wellness',
    RECEIPT_HEADER_NOTE: 'Trust in Care & Wellness',
    RECEIPT_FOOTER_NOTE: 'Thank you for your visit. Get well soon! Medicines once sold are non-returnable unless recalled.',
    DEFAULT_CURRENCY: ENV.DEFAULT_CURRENCY,
    RECEIPT_PRINTER_WIDTH: ENV.DEFAULT_RECEIPT_WIDTH,
    BRAND_COLOR: '#10b981'
  };
};

const initialSettings = getStoredSettings();
if (typeof document !== 'undefined' && initialSettings.PHARMACY_NAME) {
  document.title = `${initialSettings.PHARMACY_NAME} - POS & Management`;
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  settings: initialSettings,
  isLoading: false,

  loadSettings: async () => {
    try {
      set({ isLoading: true });
      let data: Record<string, string> | null = null;
      try {
        data = await apiClient.get<Record<string, string>>('/settings/public');
      } catch (err) {
        if (localStorage.getItem('auth_token')) {
          try {
            data = await apiClient.get<Record<string, string>>('/settings');
          } catch (innerErr) {
            // Keep cached
          }
        }
      }

      if (data && typeof data === 'object') {
        const merged = { ...get().settings, ...data };
        // Ensure aliases are synchronized
        if (merged.PHARMACY_SLMC_NO && !merged.PHARMACY_SLMC_REG) {
          merged.PHARMACY_SLMC_REG = merged.PHARMACY_SLMC_NO;
        } else if (merged.PHARMACY_SLMC_REG && !merged.PHARMACY_SLMC_NO) {
          merged.PHARMACY_SLMC_NO = merged.PHARMACY_SLMC_REG;
        }
        if (merged.TAX_IDENTIFICATION_NO && !merged.PHARMACY_TAX_NO) {
          merged.PHARMACY_TAX_NO = merged.TAX_IDENTIFICATION_NO;
        } else if (merged.PHARMACY_TAX_NO && !merged.TAX_IDENTIFICATION_NO) {
          merged.TAX_IDENTIFICATION_NO = merged.PHARMACY_TAX_NO;
        }

        if (merged.PHARMACY_NAME && typeof document !== 'undefined') {
          document.title = `${merged.PHARMACY_NAME} - POS & Management`;
        }

        try {
          localStorage.setItem('pharmacy_settings', JSON.stringify(merged));
        } catch (e) {
          // ignore localStorage errors
        }
        set({ settings: merged });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  updateSettings: (newSettings: Record<string, string>) => {
    const current = get().settings;
    const merged = { ...current, ...newSettings };
    if (merged.PHARMACY_NAME) {
      document.title = `${merged.PHARMACY_NAME} - POS & Management`;
    }
    if (merged.PHARMACY_SLMC_NO) merged.PHARMACY_SLMC_REG = merged.PHARMACY_SLMC_NO;
    if (merged.PHARMACY_SLMC_REG) merged.PHARMACY_SLMC_NO = merged.PHARMACY_SLMC_REG;
    if (merged.TAX_IDENTIFICATION_NO) merged.PHARMACY_TAX_NO = merged.TAX_IDENTIFICATION_NO;
    if (merged.PHARMACY_TAX_NO) merged.TAX_IDENTIFICATION_NO = merged.PHARMACY_TAX_NO;

    try {
      localStorage.setItem('pharmacy_settings', JSON.stringify(merged));
    } catch (e) {
      // ignore
    }
    set({ settings: merged });
  },

  getSetting: (key: string, fallback: string = '') => {
    const s = get().settings;
    if (s && s[key] !== undefined && s[key] !== '') {
      return s[key];
    }
    return fallback;
  }
}));
