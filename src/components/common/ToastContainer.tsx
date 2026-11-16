import React, { useEffect, useState, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  X
} from 'lucide-react';
import { useToastStore, Toast, ToastType } from '../../stores/useToastStore';

const TOAST_ICONS: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
  error: <XCircle className="w-5 h-5 text-rose-500 shrink-0" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />,
  info: <Info className="w-5 h-5 text-blue-500 shrink-0" />
};

const TOAST_STYLES: Record<
  ToastType,
  {
    border: string;
    bgBadge: string;
    badgeText: string;
    progressBar: string;
    accentGlow: string;
  }
> = {
  success: {
    border: 'border-emerald-500/30 dark:border-emerald-500/30 hover:border-emerald-500/60',
    bgBadge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
    badgeText: 'Success',
    progressBar: 'bg-emerald-500',
    accentGlow: 'shadow-emerald-500/10'
  },
  error: {
    border: 'border-rose-500/30 dark:border-rose-500/30 hover:border-rose-500/60',
    bgBadge: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
    badgeText: 'Error',
    progressBar: 'bg-rose-500',
    accentGlow: 'shadow-rose-500/10'
  },
  warning: {
    border: 'border-amber-500/30 dark:border-amber-500/30 hover:border-amber-500/60',
    bgBadge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
    badgeText: 'Attention',
    progressBar: 'bg-amber-500',
    accentGlow: 'shadow-amber-500/10'
  },
  info: {
    border: 'border-blue-500/30 dark:border-blue-500/30 hover:border-blue-500/60',
    bgBadge: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
    badgeText: 'Notice',
    progressBar: 'bg-blue-500',
    accentGlow: 'shadow-blue-500/10'
  }
};

interface ToastItemProps {
  toast: Toast;
  onDismiss: (id: string) => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  const duration = toast.duration ?? 4500;
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const startTimeRef = useRef<number>(Date.now());
  const remainingTimeRef = useRef<number>(duration);

  const handleDismiss = () => {
    setIsClosing(true);
    setTimeout(() => {
      onDismiss(toast.id);
    }, 200);
  };

  useEffect(() => {
    if (duration <= 0) return;

    let animFrame: number;
    const updateProgress = () => {
      if (!isPaused) {
        const elapsedSinceResume = Date.now() - startTimeRef.current;
        const currentRemaining = Math.max(0, remainingTimeRef.current - elapsedSinceResume);
        const percent = (currentRemaining / duration) * 100;
        setProgress(percent);

        if (currentRemaining <= 0) {
          handleDismiss();
          return;
        }
      }
      animFrame = requestAnimationFrame(updateProgress);
    };

    animFrame = requestAnimationFrame(updateProgress);

    return () => cancelAnimationFrame(animFrame);
  }, [isPaused, duration]);

  const handleMouseEnter = () => {
    if (duration > 0) {
      const elapsed = Date.now() - startTimeRef.current;
      remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
      setIsPaused(true);
    }
  };

  const handleMouseLeave = () => {
    if (duration > 0) {
      startTimeRef.current = Date.now();
      setIsPaused(false);
    }
  };

  const styles = TOAST_STYLES[toast.type];

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`pointer-events-auto relative w-full overflow-hidden rounded-xl border backdrop-blur-md shadow-xl transition-all duration-200 ${
        styles.border
      } ${styles.accentGlow} ${
        isClosing
          ? 'opacity-0 scale-95 translate-x-4'
          : 'opacity-100 scale-100 translate-x-0'
      } bg-white/95 dark:bg-slate-900/95`}
      style={{
        animation: !isClosing ? 'toastSlideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)' : undefined
      }}
      role="alert"
    >
      <div className="p-4 flex items-start gap-3.5">
        <div className="pt-0.5">{TOAST_ICONS[toast.type]}</div>
        <div className="flex-1 min-w-0 pr-2">
          {toast.title && (
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {toast.title}
              </span>
              <span
                className={`text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded ${styles.bgBadge}`}
              >
                {styles.badgeText}
              </span>
            </div>
          )}
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-snug break-words">
            {toast.message}
          </p>
        </div>
        <button
          onClick={handleDismiss}
          className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {duration > 0 && (
        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/80">
          <div
            className={`h-full transition-none ${styles.progressBar}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 inset-x-4 sm:inset-x-auto sm:top-5 sm:right-5 z-[9999] pointer-events-none flex flex-col gap-2.5 sm:max-w-md w-full"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={removeToast} />
      ))}
    </div>
  );
};

