import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
  createdAt: number;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id' | 'createdAt'>) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (toast) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: Toast = {
      ...toast,
      id,
      duration: toast.duration !== undefined ? toast.duration : 4000,
      createdAt: Date.now()
    };
    set((state) => ({
      // Keep at most 4 toasts visible to keep the screen uncluttered
      toasts: [...state.toasts.slice(-3), newToast]
    }));
    return id;
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    })),
  clearToasts: () => set({ toasts: [] })
}));

export const toast = {
  success: (message: string, title?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: 'success',
      title: title || 'Success',
      message,
      duration
    }),
  error: (message: string, title?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: 'error',
      title: title || 'Error',
      message,
      duration: duration ?? 5000
    }),
  warning: (message: string, title?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: 'warning',
      title: title || 'Attention',
      message,
      duration
    }),
  info: (message: string, title?: string, duration?: number) =>
    useToastStore.getState().addToast({
      type: 'info',
      title: title || 'Notice',
      message,
      duration
    }),
  show: (options: { type?: ToastType; title?: string; message: string; duration?: number }) =>
    useToastStore.getState().addToast({
      type: options.type || 'info',
      title: options.title,
      message: options.message,
      duration: options.duration
    })
};

/**
 * Global override for window.alert to automatically route any legacy or direct alert()
 * calls to the modern popup toast notification.
 */
export const initGlobalAlertOverride = () => {
  if (typeof window !== 'undefined') {
    window.alert = (message?: any) => {
      const msg = typeof message === 'string' ? message : (message?.message || JSON.stringify(message ?? ''));
      const lower = msg.toLowerCase();

      if (
        lower.includes('success') ||
        lower.includes('approved') ||
        lower.includes('registered') ||
        lower.includes('settled') ||
        lower.includes('restored') ||
        lower.includes('relocated') ||
        lower.includes('dispatched') ||
        lower.includes('created') ||
        lower.includes('perfect stock match') ||
        lower.includes('audit submitted')
      ) {
        toast.success(msg);
      } else if (
        lower.includes('failed') ||
        lower.includes('error') ||
        lower.includes('invalid') ||
        lower.includes('cannot') ||
        lower.includes('denied') ||
        lower.includes('unauthorized') ||
        lower.includes('exceeded')
      ) {
        toast.error(msg);
      } else if (
        lower.includes('no active stock') ||
        lower.includes('required') ||
        lower.includes('please') ||
        lower.includes('must') ||
        lower.includes('warning') ||
        lower.includes('no data') ||
        lower.includes('no medicines')
      ) {
        toast.warning(msg, 'Stock & Validation Alert');
      } else {
        toast.info(msg);
      }
    };
  }
};

