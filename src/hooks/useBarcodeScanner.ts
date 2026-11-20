import { useEffect, useRef } from 'react';

interface BarcodeScannerOptions {
  onScan: (barcode: string) => void;
  maxIntervalMs?: number;
  minLength?: number;
}

export const useBarcodeScanner = ({
  onScan,
  maxIntervalMs = 75,
  minLength = 3
}: BarcodeScannerOptions) => {
  const bufferRef = useRef<string>('');
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in a modal or non-pos search input
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        target.id !== 'pos-main-search'
      ) {
        return;
      }

      const now = performance.now();
      const interval = now - lastTimeRef.current;
      lastTimeRef.current = now;

      if (e.key === 'Enter') {
        let code = bufferRef.current.trim();
        // If buffer was empty/cleared by typing speed, check pos-main-search input value
        if (code.length < minLength && target && target.id === 'pos-main-search') {
          code = (target as HTMLInputElement).value.trim();
        }

        if (code.length >= minLength) {
          e.preventDefault();
          onScan(code);
        }
        bufferRef.current = '';
        return;
      }

      // If characters arrive too slowly (human typing vs hardware scanner), clear buffer
      if (interval > maxIntervalMs) {
        bufferRef.current = '';
      }

      if (e.key && e.key.length === 1) {
        bufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onScan, maxIntervalMs, minLength]);
};

