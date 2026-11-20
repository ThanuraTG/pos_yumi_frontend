import React, { useEffect, useRef } from 'react';
import { renderQrToCanvas, QrErrorCorrectionLevel } from '../../utils/qrCode';

interface QrCodeProps {
  value: string;
  size?: number;
  className?: string;
  errorCorrectionLevel?: QrErrorCorrectionLevel;
  fgColor?: string;
  bgColor?: string;
  includeBadge?: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

/**
 * Universally Scannable ISO/IEC 18004 Standard QR Code Component
 * Compatible with all Android Cameras, iPhone Cameras, and Google Lens.
 */
export const QrCode: React.FC<QrCodeProps> = ({
  value,
  size = 220,
  className = '',
  errorCorrectionLevel = 'M',
  fgColor = '#0f172a',
  bgColor = '#ffffff',
  includeBadge = false,
  onCanvasReady
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !value || value.trim().length === 0) return;

    try {
      const canvas = canvasRef.current;
      renderQrToCanvas(canvas, value.trim(), {
        size,
        margin: 4, // 4-module quiet zone required by ISO 18004 standard
        fgColor,
        bgColor,
        errorCorrectionLevel,
        includeBadge
      });

      if (onCanvasReady) {
        onCanvasReady(canvas);
      }
    } catch (err) {
      console.error('Failed to render QR Code on canvas:', err);
    }
  }, [value, size, errorCorrectionLevel, fgColor, bgColor, includeBadge, onCanvasReady]);

  return (
    <div
      className={`inline-flex flex-col items-center justify-center p-3 bg-white rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 ${className}`}
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="rounded-xl block"
      />
    </div>
  );
};

export default QrCode;
