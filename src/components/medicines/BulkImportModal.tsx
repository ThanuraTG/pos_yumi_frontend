import React, { useState, useRef } from 'react';
import {
  Upload,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
  FileText,
  Loader2,
  HelpCircle
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { ENV } from '../../config/env';
import { apiClient } from '../../services/api.client';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    errors: string[];
  } | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Template CSV Download
  const handleDownloadTemplate = () => {
    const headers = [
      'brandName',
      'genericName',
      'categoryName',
      'dosageForm',
      'strength',
      'purchasePrice',
      'sellingPrice',
      'mrp',
      'barcode',
      'packSize',
      'baseUnit',
      'purchaseUnit',
      'reorderLevel',
      'prescriptionRequired',
      'storageCondition',
      'manufacturerName',
      'initialStock',
      'batchNumber',
      'expiryDate',
      'description',
      'sideEffects'
    ];

    const sampleRow1 = [
      'Panadol 500mg',
      'Paracetamol',
      'Analgesics',
      'TABLET',
      '500mg',
      '3.50',
      '5.00',
      '5.00',
      '8901234567890',
      '100 Tablets Box',
      'TABLET',
      'Box',
      '100',
      'false',
      'Store below 25°C',
      'GlaxoSmithKline',
      '500',
      'LOT-2026-001',
      '2028-12-31',
      'For fever and pain relief',
      'May cause liver impairment in excessive dosage'
    ];

    const sampleRow2 = [
      'Amoxil 250mg/5ml',
      'Amoxicillin',
      'Antibiotics',
      'SUSPENSION',
      '250mg/5ml',
      '450.00',
      '620.00',
      '650.00',
      '8901234567891',
      '100ml Bottle',
      'BOTTLE',
      'Box',
      '20',
      'true',
      'Refrigerate 2°C - 8°C',
      'GlaxoSmithKline',
      '30',
      'LOT-2026-002',
      '2027-06-30',
      'Broad spectrum antibiotic suspension',
      'Mild diarrhea, nausea, allergic rashes'
    ];

    const formatCsvRow = (cells: string[]) =>
      cells.map((c) => (c.includes(',') || c.includes('"') || c.includes('\n') ? `"${c.replace(/"/g, '""')}"` : c)).join(',');

    const csvContent = [formatCsvRow(headers), formatCsvRow(sampleRow1), formatCsvRow(sampleRow2)].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${ENV.APP_NAME.toLowerCase()}_medicine_import_template.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Robust RFC 4180 multi-line CSV parser
  const parseCsvRows = (text: string): string[][] => {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        if (inQuotes && text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if ((char === '\n' || char === '\r') && !inQuotes) {
        if (char === '\r' && text[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }

    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }

    return rows;
  };

  // Parse CSV client-side
  const parseCSV = (text: string) => {
    try {
      const allRows = parseCsvRows(text);
      if (allRows.length < 2) {
        throw new Error('CSV file must have a header row and at least one data row.');
      }

      const headers = allRows[0].map((h) => h.trim());

      const rows: any[] = [];
      for (let i = 1; i < allRows.length; i++) {
        const values = allRows[i];

        const obj: any = {};
        headers.forEach((header, idx) => {
          obj[header] = values[idx] ?? '';
        });

        if (obj.brandName || obj.name) {
          rows.push(obj);
        }
      }

      setParsedRows(rows);
      setParseError(null);
    } catch (err: any) {
      setParseError(err.message || 'Failed to parse CSV file.');
      setParsedRows([]);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setImportResult(null);
    setIsParsing(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      parseCSV(content);
    };
    reader.onerror = () => {
      setParseError('Failed to read selected file.');
      setIsParsing(false);
    };
    reader.readAsText(selectedFile);
  };

  // Submit bulk import to backend
  const handleExecuteImport = async () => {
    if (parsedRows.length === 0) return;

    setIsImporting(true);
    setImportResult(null);

    try {
      const res: any = await apiClient.post('/medicines/bulk-import', {
        items: parsedRows
      });

      setImportResult({
        success: true,
        importedCount: res.importedCount || 0,
        skippedCount: res.skippedCount || 0,
        errors: res.errors || []
      });

      if (res.importedCount > 0) {
        onSuccess();
      }
    } catch (err: any) {
      setImportResult({
        success: false,
        importedCount: 0,
        skippedCount: parsedRows.length,
        errors: [err.response?.data?.message || err.message || 'Import failed']
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setParsedRows([]);
    setImportResult(null);
    setParseError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Bulk Medicine Import (CSV / Excel)" maxWidth="xl">
      <div className="space-y-5">
        {/* Step 1: Download Template */}
        <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-300 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Step 1: Download Standard Excel / CSV Template</span>
            </h4>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-400/80 mt-0.5">
              Use this pre-formatted CSV template containing all pharmaceutical columns, pricing, and initial stock fields.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadTemplate}
            className="gap-1.5 whitespace-nowrap bg-white dark:bg-slate-900 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Template CSV</span>
          </Button>
        </div>

        {/* Step 2: Upload CSV File */}
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
            <Upload className="w-4 h-4 text-emerald-600" />
            <span>Step 2: Choose Prepared CSV File</span>
          </h4>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50/50 dark:bg-slate-900/50 transition-all group"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv,text/csv"
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 mx-auto flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
              <Upload className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {file ? file.name : 'Click to select or drag and drop your CSV file'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Supports .csv files with standard UTF-8 encoding
            </p>
          </div>
        </div>

        {/* Parsing Error */}
        {parseError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
            <XCircle className="w-4 h-4 flex-shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Step 3: Preview Parsed Records */}
        {parsedRows.length > 0 && !importResult && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Parsed Medicines Preview ({parsedRows.length} rows ready)
              </span>
              <button
                onClick={handleReset}
                className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Brand Name</th>
                    <th className="px-3 py-2">Generic Name</th>
                    <th className="px-3 py-2">Form</th>
                    <th className="px-3 py-2">Strength</th>
                    <th className="px-3 py-2 text-right">Cost ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-3 py-2 text-right">Retail ({ENV.DEFAULT_CURRENCY})</th>
                    <th className="px-3 py-2 text-right">Initial Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                  {parsedRows.slice(0, 15).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-1.5 text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-1.5 font-bold text-slate-900 dark:text-white font-sans">
                        {row.brandName || '-'}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300 font-sans">
                        {row.genericName || row.name || '-'}
                      </td>
                      <td className="px-3 py-1.5 text-slate-500">{row.dosageForm || 'TABLET'}</td>
                      <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">{row.strength || '-'}</td>
                      <td className="px-3 py-1.5 text-right">{row.purchasePrice || '-'}</td>
                      <td className="px-3 py-1.5 text-right font-bold">{row.sellingPrice || '-'}</td>
                      <td className="px-3 py-1.5 text-right text-emerald-600">{row.initialStock || '0'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsedRows.length > 15 && (
              <p className="text-[11px] text-slate-400 text-center">
                + {parsedRows.length - 15} more rows will be imported in bulk
              </p>
            )}
          </div>
        )}

        {/* Step 4: Import Results Summary */}
        {importResult && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="flex items-center gap-2">
              {importResult.importedCount > 0 ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              )}
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Import Process Completed: {importResult.importedCount} medicines imported
              </h4>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl">
                <span className="text-emerald-800 dark:text-emerald-300 block font-semibold">Successfully Added</span>
                <strong className="text-lg text-emerald-700 dark:text-emerald-400">{importResult.importedCount}</strong>
              </div>
              <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl">
                <span className="text-amber-800 dark:text-amber-300 block font-semibold">Skipped / Duplicates</span>
                <strong className="text-lg text-amber-700 dark:text-amber-400">{importResult.skippedCount}</strong>
              </div>
            </div>

            {importResult.errors.length > 0 && (
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-h-36 overflow-y-auto">
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mb-1">Warnings / Errors Log:</p>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5 list-disc pl-4">
                  {importResult.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose} disabled={isImporting}>
            {importResult ? 'Close' : 'Cancel'}
          </Button>

          {parsedRows.length > 0 && !importResult && (
            <Button
              variant="primary"
              onClick={handleExecuteImport}
              disabled={isImporting || parsedRows.length === 0}
              className="gap-1.5 shadow-md shadow-emerald-500/20"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Importing {parsedRows.length} Items...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Execute Bulk Import ({parsedRows.length} Medicines)</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
