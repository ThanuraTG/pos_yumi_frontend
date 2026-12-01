import React, { useState, useEffect, useRef } from 'react';
import {
  QrCode,
  Link2,
  Download,
  FileCode,
  Copy,
  Printer,
  Sparkles,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Smartphone,
  Info,
  ShieldCheck,
  Palette,
  Sliders,
  Share2,
  X,
  Layers,
  ArrowRight
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { toast } from '../stores/useToastStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { ENV } from '../config/env';
import {
  renderQrToCanvas,
  downloadQrAsPng,
  downloadQrAsSvg,
  printQrCode,
  generateQrMatrix,
  QrErrorCorrectionLevel
} from '../utils/qrCode';

export const QrGeneratorPage: React.FC = () => {
  const { settings } = useSettingsStore();
  const rawPhone = (settings.PHARMACY_PHONE || ENV.PHARMACY_PHONE || '').replace(/\D/g, '') || '94112345678';
  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME || 'Pharmacy';

  // Input URL State
  const defaultUrl = `${window.location.origin}/customer/register`;
  const [url, setUrl] = useState<string>(defaultUrl);
  const [activeUrl, setActiveUrl] = useState<string>(defaultUrl);

  // QR Customization Settings (default to High EC when center badge is enabled)
  const [ecLevel, setEcLevel] = useState<QrErrorCorrectionLevel>('H');
  const [fgColor, setFgColor] = useState<string>('#0f172a'); // Slate 900
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [includeBadge, setIncludeBadge] = useState<boolean>(true);
  const [qrSize, setQrSize] = useState<number>(360);
  const [autoRegenerate, setAutoRegenerate] = useState<boolean>(true);

  // Metadata State
  const [qrMeta, setQrMeta] = useState<{ version: number; modules: number } | null>(null);
  const [isValidUrl, setIsValidUrl] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  // Canvas Reference
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Preset Quick URLs
  const presetUrls = [
    {
      title: 'Customer Self-Registration',
      description: 'Counter QR for patient signups & WhatsApp refill alerts',
      url: `${window.location.origin}/customer/register`,
      badge: 'Counter Signup'
    },
    {
      title: 'Pharmacy Web Portal',
      description: 'Main online POS & pharmacy catalog landing page',
      url: window.location.origin,
      badge: 'Portal'
    },
    {
      title: 'WhatsApp Customer Hotline',
      description: 'Direct WhatsApp chat for prescription orders',
      url: `https://wa.me/${rawPhone}?text=${encodeURIComponent(`Hello ${pharmacyName}, I would like to order medicines`)}`,
      badge: 'WhatsApp'
    },
    {
      title: 'Patient Quick Register Alias',
      description: 'Short customer registration and check-in link',
      url: `${window.location.origin}/register`,
      badge: 'Short URL'
    }
  ];

  // Palette color presets
  const colorPresets = [
    { label: 'Charcoal Black', hex: '#0f172a' },
    { label: 'Emerald Health', hex: '#059669' },
    { label: 'Navy Clinical', hex: '#1e3a8a' },
    { label: 'Royal Violet', hex: '#581c87' },
    { label: 'Crimson Red', hex: '#991b1b' },
    { label: 'Teal Pharma', hex: '#0f766e' }
  ];

  // Normalize URL if protocol is omitted
  const formatTargetUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('mailto:') &&
      !trimmed.startsWith('tel:')
    ) {
      return `https://${trimmed}`;
    }
    return trimmed;
  };

  // Validate URL format
  const validateUrl = (testUrl: string): boolean => {
    if (!testUrl || testUrl.trim().length === 0) return false;
    try {
      // Must be a valid URI (starts with http, https, or custom scheme like tel:, mailto:)
      const parsed = new URL(testUrl);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:' || parsed.protocol === 'tel:';
    } catch {
      // If no protocol was provided, allow if it looks like a domain or path
      return testUrl.includes('.') && !testUrl.includes(' ');
    }
  };

  // Render QR Code onto Canvas
  const renderCurrentQr = (targetUrl: string) => {
    if (!targetUrl || targetUrl.trim().length === 0) {
      setQrMeta(null);
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
      return;
    }

    try {
      const formattedUrl = formatTargetUrl(targetUrl);

      const meta = generateQrMatrix(formattedUrl, ecLevel);
      setQrMeta({ version: meta.version, modules: meta.size });
      setIsValidUrl(validateUrl(formattedUrl));

      if (canvasRef.current) {
        renderQrToCanvas(canvasRef.current, formattedUrl, {
          size: qrSize,
          margin: 4,
          fgColor,
          bgColor,
          errorCorrectionLevel: ecLevel,
          includeBadge
        });
      }
    } catch (err) {
      console.error('QR Generation failed:', err);
      toast.error('Failed to generate QR code for this URL. Data may be too long.');
    }
  };

  // Update QR when activeUrl or styling changes
  useEffect(() => {
    renderCurrentQr(activeUrl);
  }, [activeUrl, ecLevel, fgColor, bgColor, includeBadge, qrSize]);

  // Handle URL input changes
  const handleUrlInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setUrl(newVal);
    if (autoRegenerate) {
      setActiveUrl(newVal.trim() ? formatTargetUrl(newVal) : '');
    }
  };

  // Explicit Generate Button click
  const handleGenerateClick = () => {
    if (!url || url.trim().length === 0) {
      toast.error('Please enter a URL first.');
      return;
    }
    const formatted = formatTargetUrl(url);
    setUrl(formatted);
    setActiveUrl(formatted);
    renderCurrentQr(formatted);
    toast.success('QR Code successfully generated!');
  };

  // Copy URL to clipboard
  const handleCopyUrl = async () => {
    const target = formatTargetUrl(activeUrl);
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      toast.success('URL copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy to clipboard.');
    }
  };

  // Download PNG
  const handleDownloadPng = () => {
    const target = formatTargetUrl(activeUrl);
    if (!target) return;
    const cleanName = target.replace(/[^a-zA-Z0-9]/g, '-').slice(0, 30);
    const filename = `qr-${cleanName}-${Date.now()}.png`;
    downloadQrAsPng(target, filename, {
      size: 1024, // High resolution 1024x1024 for crisp mobile camera scanning
      margin: 4,
      fgColor,
      bgColor,
      errorCorrectionLevel: ecLevel,
      includeBadge
    });
    toast.success('High-Resolution PNG downloaded!');
  };

  // Download SVG
  const handleDownloadSvg = () => {
    const target = formatTargetUrl(activeUrl);
    if (!target) return;
    const cleanName = target.replace(/[^a-zA-Z0-9]/g, '-').slice(0, 30);
    const filename = `qr-${cleanName}-${Date.now()}.svg`;
    downloadQrAsSvg(target, filename, {
      margin: 4,
      fgColor,
      bgColor,
      errorCorrectionLevel: ecLevel
    });
    toast.success('Vector SVG downloaded!');
  };

  // Print QR Code
  const handlePrint = () => {
    const target = formatTargetUrl(activeUrl);
    if (!target) return;
    const pharmacyName = useSettingsStore.getState().settings.PHARMACY_NAME || ENV.PHARMACY_NAME || 'PharmaSys Retail Pharmacy';
    printQrCode(
      target,
      'Scan to Open Link',
      pharmacyName,
      {
        margin: 4,
        fgColor,
        bgColor,
        errorCorrectionLevel: ecLevel
      }
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 uppercase tracking-wider">
              Marketing & Counter Tools
            </span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <QrCode className="w-7 h-7 text-emerald-600" />
            <span>QR Code Generator</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Create scannable QR codes for counter patient registration, online store, WhatsApp hotline, or any custom URL link.
          </p>
        </div>

        {/* Action Header Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="flex items-center gap-1.5 shadow-xs"
          >
            <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>Print Tent Card</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadPng}
            className="flex items-center gap-1.5 shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </Button>
        </div>
      </div>

      {/* Main Content Grid: Left Configuration & Right Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: URL Input & Settings (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. URL Entry Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Link2 className="w-4 h-4 text-emerald-600" />
                <span>Target Web URL or Link</span>
              </label>
              <span className="text-xs text-slate-400 font-mono">
                {url.length} chars
              </span>
            </div>

            {/* Input Bar */}
            <div className="relative">
              <input
                type="text"
                value={url}
                onChange={handleUrlInputChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleGenerateClick();
                }}
                placeholder="https://your-pharmacy.lk/register or any valid link"
                className="w-full pl-4 pr-10 py-3 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all font-mono"
              />
              {url && (
                <button
                  onClick={() => {
                    setUrl('');
                    setActiveUrl('');
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                  title="Clear URL"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Auto-Regenerate Toggle & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={autoRegenerate}
                  onChange={(e) => setAutoRegenerate(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <span>Live auto-regenerate as you type</span>
              </label>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveUrl(url);
                    renderCurrentQr(url);
                  }}
                  className="flex items-center gap-1.5"
                  title="Regenerate QR"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleGenerateClick}
                  className="flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate QR Code</span>
                </Button>
              </div>
            </div>

            {/* URL Validation Notice */}
            {!isValidUrl && url.length > 0 && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Tip: For optimal mobile scanning, make sure your URL begins with <strong className="font-mono">https://</strong>.
                </span>
              </div>
            )}
          </div>

          {/* 2. Quick Preset URL Templates */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>Pharmacy Quick Link Presets</span>
            </h3>
            <p className="text-xs text-slate-500">
              Click any ready-to-use counter preset below to populate the URL input immediately:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {presetUrls.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setUrl(preset.url);
                    setActiveUrl(preset.url);
                    renderCurrentQr(preset.url);
                    toast.info(`Loaded preset: ${preset.title}`);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2 group ${
                    activeUrl === preset.url
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 ring-1 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {preset.title}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                      {preset.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    {preset.description}
                  </p>
                  <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 truncate flex items-center gap-1">
                    <ArrowRight className="w-3 h-3" />
                    <span className="truncate">{preset.url}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Design & Error Correction Styling */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-600" />
              <span>QR Styling & Scanning Parameters</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Color Preset Palette */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-slate-400" />
                  <span>Foreground Color</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {colorPresets.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => setFgColor(c.hex)}
                      className={`w-7 h-7 rounded-lg border transition-transform flex items-center justify-center ${
                        fgColor === c.hex
                          ? 'ring-2 ring-emerald-500 ring-offset-2 scale-110'
                          : 'border-slate-300 dark:border-slate-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    />
                  ))}
                  {/* Custom Hex input */}
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                    title="Custom color picker"
                  />
                </div>
              </div>

              {/* Error Correction Level */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>Error Correction Level</span>
                </label>
                <select
                  value={ecLevel}
                  onChange={(e) => setEcLevel(e.target.value as QrErrorCorrectionLevel)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="L">L - Low (~7% recovery)</option>
                  <option value="M">M - Medium (~15% recovery, Recommended)</option>
                  <option value="Q">Q - Quartile (~25% recovery)</option>
                  <option value="H">H - High (~30% recovery, Best with logo)</option>
                </select>
              </div>

              {/* Center Emblem Badge Toggle */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <span>Center Pharmacy Emblem</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const next = !includeBadge;
                    setIncludeBadge(next);
                    if (next && (ecLevel === 'L' || ecLevel === 'M')) {
                      setEcLevel('H');
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    includeBadge
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span>Include Pharmacy Cross Badge</span>
                  <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${includeBadge ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-400'}`}>
                    {includeBadge && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </span>
                </button>
              </div>

              {/* Size Setting */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <span>Display Preview Size</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[280, 360, 420].map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setQrSize(sz)}
                      className={`px-2.5 py-1.5 text-xs rounded-lg font-medium border transition-colors ${
                        qrSize === sz
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent font-bold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Live QR Preview & Action Downloads (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Main Display Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm text-center space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                <span>Live QR Output</span>
              </span>
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3 h-3" />
                <span>Camera Scannable</span>
              </div>
            </div>

            {/* QR Code Canvas Rendering Area */}
            <div className="flex justify-center items-center py-4">
              <div
                className="p-4 rounded-2xl bg-white shadow-md border border-slate-100 transition-all relative group"
                style={{ backgroundColor: bgColor }}
              >
                <canvas
                  ref={canvasRef}
                  className="rounded-lg max-w-full h-auto block"
                  style={{
                    width: `${Math.min(qrSize, 340)}px`,
                    height: `${Math.min(qrSize, 340)}px`
                  }}
                />
              </div>
            </div>

            {/* Encoded URL Display Bar */}
            <div className="space-y-1.5 text-left">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Encoded Destination URL
              </span>
              <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl">
                <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate flex-1 select-all">
                  {activeUrl || 'No URL specified'}
                </span>
                <button
                  onClick={handleCopyUrl}
                  className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 transition-colors shrink-0"
                  title="Copy URL"
                >
                  {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 transition-colors shrink-0"
                  title="Open URL in new tab"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* Primary Action Buttons (PNG, SVG, Copy, Print) */}
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Button
                variant="primary"
                onClick={handleDownloadPng}
                className="flex items-center justify-center gap-2 text-xs py-2.5 shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </Button>

              <Button
                variant="secondary"
                onClick={handleDownloadSvg}
                className="flex items-center justify-center gap-2 text-xs py-2.5"
              >
                <FileCode className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span>Download SVG</span>
              </Button>

              <Button
                variant="outline"
                onClick={handleCopyUrl}
                className="flex items-center justify-center gap-2 text-xs py-2.5"
              >
                <Copy className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span>{copied ? 'Copied!' : 'Copy URL'}</span>
              </Button>

              <Button
                variant="outline"
                onClick={handlePrint}
                className="flex items-center justify-center gap-2 text-xs py-2.5"
              >
                <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span>Print Poster</span>
              </Button>
            </div>

            {/* Technical Metadata */}
            {qrMeta && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                <span>Standard: ISO 18004</span>
                <span>Version: V{qrMeta.version} ({qrMeta.modules}x{qrMeta.modules})</span>
                <span>EC: Level {ecLevel}</span>
              </div>
            )}
          </div>

          {/* Mobile Camera Scan Instructions Card */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span>How Customers & Staff Scan This QR:</span>
            </h4>
            <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-disc list-inside">
              <li><strong>iPhone / iPad</strong>: Open the standard Camera app and point at the QR code. Tap the Safari banner that appears.</li>
              <li><strong>Android Phones (Samsung, Xiaomi, Pixel)</strong>: Open the default Camera or Google Lens and point at the code to automatically open the browser.</li>
              <li><strong>WhatsApp</strong>: Built-in document or WhatsApp camera instantly recognizes web links.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QrGeneratorPage;
