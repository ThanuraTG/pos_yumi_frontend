import React, { useEffect } from 'react';
import { AlertTriangle, LogOut, Info, X } from 'lucide-react';
import { useConfirmStore } from '../../stores/useConfirmStore';

export const ConfirmModal: React.FC = () => {
  const {
    isOpen,
    title,
    message,
    confirmText,
    cancelText,
    type,
    handleConfirm,
    handleCancel
  } = useConfirmStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        handleCancel();
      } else if (e.key === 'Enter') {
        // Allow quick Enter to confirm
        e.preventDefault();
        handleConfirm();
      }
    };

    let prevOverflow: string | null = null;
    if (isOpen) {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      if (isOpen) {
        document.body.style.overflow = prevOverflow || 'unset';
        window.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [isOpen, handleCancel, handleConfirm]);

  if (!isOpen) return null;

  const isSignOut =
    title.toLowerCase().includes('sign out') ||
    title.toLowerCase().includes('log out') ||
    message.toLowerCase().includes('sign out') ||
    message.toLowerCase().includes('log out');

  const renderIcon = () => {
    if (isSignOut) {
      return (
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/60 flex items-center justify-center shrink-0 shadow-xs">
          <LogOut className="w-6 h-6" />
        </div>
      );
    }

    if (type === 'danger') {
      return (
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/60 flex items-center justify-center shrink-0 shadow-xs">
          <AlertTriangle className="w-6 h-6" />
        </div>
      );
    }

    if (type === 'warning') {
      return (
        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center shrink-0 shadow-xs">
          <AlertTriangle className="w-6 h-6" />
        </div>
      );
    }

    return (
      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-center shrink-0 shadow-xs">
        <Info className="w-6 h-6" />
      </div>
    );
  };

  const getConfirmButtonClass = () => {
    if (type === 'danger') {
      return 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/25 active:scale-95';
    }
    if (type === 'warning') {
      return 'bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-600/25 active:scale-95';
    }
    return 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25 active:scale-95';
  };

  return (
    <div className="fixed inset-0 z-[10000] overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200"
          onClick={handleCancel}
        />

        {/* Modal Card */}
        <div
          role="dialog"
          aria-modal="true"
          className="relative w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-slate-900 p-6 text-left align-middle shadow-2xl transition-all border border-slate-200 dark:border-slate-800 z-10 animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Close X Button */}
          <button
            onClick={handleCancel}
            className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-4">
            {renderIcon()}
            <div className="flex-1 min-w-0 pr-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {message}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors active:scale-95"
            >
              {cancelText}
            </button>
            <button
              type="button"
              autoFocus
              onClick={handleConfirm}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-2 ${getConfirmButtonClass()}`}
            >
              {isSignOut && <LogOut className="w-4 h-4" />}
              <span>{confirmText}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

