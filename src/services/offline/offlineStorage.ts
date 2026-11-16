/**
 * PharmaSys Offline Storage Engine
 * High-performance client-side IndexedDB repository for offline POS operations.
 * Caches medicines, batches, customers, cash sessions, and queues offline sales.
 */

import { ENV } from '../../config/env';

export interface CachedBatch {
  id: string;
  batchNumber: string;
  expiryDate: string;
  mfgDate?: string;
  costPrice: number;
  sellingPrice: number;
  quantityOnHand: number;
  status: string;
  rackLocation?: string;
}

export interface CachedMedicine {
  id: string;
  name: string;
  brandName: string;
  skuCode?: string;
  barcode?: string;
  category?: { id: string; name: string; code: string };
  generic?: { id: string; name: string };
  dosageForm?: string;
  strength?: string;
  baseUnit?: string;
  prescriptionRequired?: boolean;
  units?: any[];
  batches: CachedBatch[];
  updatedAt: number;
}

export interface OfflineSaleItem {
  medicineId: string;
  medicineName: string;
  brandName: string;
  batchId: string;
  batchNumber: string;
  unitId?: string;
  quantity: number;
  unitPrice: number;
  unitCostSnapshot: number;
  discountAmount?: number;
  lineTotal: number;
}

export interface OfflinePayment {
  method: string;
  amount: number;
  referenceCode?: string;
}

export interface OfflineSaleRecord {
  id: string; // Local UUID or unique key
  idempotencyKey: string;
  invoiceNumber: string;
  cashierId: string;
  cashierName: string;
  cashSessionId?: string;
  customerId?: string;
  customerName: string;
  prescriptionId?: string;
  items: OfflineSaleItem[];
  payments: OfflinePayment[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  amountPaid: number;
  changeAmount: number;
  offlineCreatedAt: string; // ISO
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncError?: string;
  syncedAt?: string;
  rawInvoice?: any;
}

const DB_NAME = ENV.OFFLINE_DB_NAME;
const DB_VERSION = 1;

class OfflineStorageService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        return reject(new Error('IndexedDB is not supported in this environment.'));
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // 1. Medicines Store
        if (!db.objectStoreNames.contains('medicines')) {
          const medStore = db.createObjectStore('medicines', { keyPath: 'id' });
          medStore.createIndex('brandName', 'brandName', { unique: false });
          medStore.createIndex('name', 'name', { unique: false });
          medStore.createIndex('barcode', 'barcode', { unique: false });
          medStore.createIndex('skuCode', 'skuCode', { unique: false });
        }

        // 2. Offline Sales Queue
        if (!db.objectStoreNames.contains('offlineSales')) {
          const salesStore = db.createObjectStore('offlineSales', { keyPath: 'idempotencyKey' });
          salesStore.createIndex('syncStatus', 'syncStatus', { unique: false });
          salesStore.createIndex('offlineCreatedAt', 'offlineCreatedAt', { unique: false });
          salesStore.createIndex('invoiceNumber', 'invoiceNumber', { unique: true });
        }

        // 3. Offline Key-Value / Meta (Session, App settings)
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return this.dbPromise;
  }

  // -----------------------------------------------------------------
  // MEDICINES CATALOG CACHE
  // -----------------------------------------------------------------

  async saveMedicines(medicines: any[]): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('medicines', 'readwrite');
    const store = tx.objectStore('medicines');

    for (const med of medicines) {
      const cachedMed: CachedMedicine = {
        id: String(med.id),
        name: med.name || '',
        brandName: med.brandName || med.name || 'Unnamed',
        skuCode: med.skuCode || '',
        barcode: med.barcode || '',
        category: med.category ? { id: String(med.category.id), name: med.category.name, code: med.category.code } : undefined,
        generic: med.generic ? { id: String(med.generic.id), name: med.generic.name } : undefined,
        dosageForm: med.dosageForm || 'TABLET',
        strength: med.strength || '',
        baseUnit: med.baseUnit || 'Unit',
        prescriptionRequired: !!med.prescriptionRequired,
        units: med.units || [],
        batches: (med.batches || []).map((b: any) => ({
          id: String(b.id),
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate,
          mfgDate: b.mfgDate,
          costPrice: Number(b.costPrice || 0),
          sellingPrice: Number(b.sellingPrice || 0),
          quantityOnHand: Number(b.quantityOnHand || 0),
          status: b.status || 'ACTIVE',
          rackLocation: b.rackLocation || ''
        })),
        updatedAt: Date.now()
      };
      store.put(cachedMed);
    }

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllMedicines(): Promise<CachedMedicine[]> {
    const db = await this.getDB();
    const tx = db.transaction('medicines', 'readonly');
    const store = tx.objectStore('medicines');
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async searchMedicines(query: string, categoryFilter = 'ALL'): Promise<CachedMedicine[]> {
    const all = await this.getAllMedicines();
    const now = new Date();
    const q = query.trim().toLowerCase();

    return all.filter((med) => {
      // Category filter
      if (categoryFilter !== 'ALL') {
        const catName = med.category?.name?.toUpperCase() || '';
        const formName = med.dosageForm?.toUpperCase() || '';
        if (!catName.includes(categoryFilter) && !formName.includes(categoryFilter)) {
          return false;
        }
      }

      // If empty query, return items that have stock
      if (!q) {
        return med.batches.some(
          (b) => b.status === 'ACTIVE' && b.quantityOnHand > 0 && new Date(b.expiryDate) > now
        );
      }

      // Query match (barcode, brandName, genericName, SKU)
      const brandMatch = med.brandName.toLowerCase().includes(q);
      const nameMatch = med.name.toLowerCase().includes(q);
      const genericMatch = med.generic?.name?.toLowerCase().includes(q) || false;
      const barcodeMatch = med.barcode?.toLowerCase() === q;
      const skuMatch = med.skuCode?.toLowerCase().includes(q) || false;
      const unitBarcodeMatch = med.units?.some((u: any) => u.barcode && u.barcode.toLowerCase() === q);

      return brandMatch || nameMatch || genericMatch || barcodeMatch || skuMatch || unitBarcodeMatch;
    });
  }

  async deductBatchStock(batchId: string, quantity: number): Promise<void> {
    const db = await this.getDB();
    const all = await this.getAllMedicines();

    for (const med of all) {
      const batchIndex = med.batches.findIndex((b) => String(b.id) === String(batchId));
      if (batchIndex !== -1) {
        const batch = med.batches[batchIndex];
        batch.quantityOnHand = Math.max(0, batch.quantityOnHand - quantity);

        const tx = db.transaction('medicines', 'readwrite');
        tx.objectStore('medicines').put(med);
        await new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        break;
      }
    }
  }

  // -----------------------------------------------------------------
  // OFFLINE SALES QUEUE
  // -----------------------------------------------------------------

  async saveOfflineSale(sale: OfflineSaleRecord): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('offlineSales', 'readwrite');
    const store = tx.objectStore('offlineSales');
    store.put(sale);

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getPendingOfflineSales(): Promise<OfflineSaleRecord[]> {
    const db = await this.getDB();
    const tx = db.transaction('offlineSales', 'readonly');
    const store = tx.objectStore('offlineSales');
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        const records: OfflineSaleRecord[] = request.result || [];
        const pending = records.filter(
          (r) => r.syncStatus === 'PENDING' || r.syncStatus === 'FAILED'
        );
        // Order by oldest first for correct chronological replay
        pending.sort(
          (a, b) => new Date(a.offlineCreatedAt).getTime() - new Date(b.offlineCreatedAt).getTime()
        );
        resolve(pending);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getAllOfflineSales(): Promise<OfflineSaleRecord[]> {
    const db = await this.getDB();
    const tx = db.transaction('offlineSales', 'readonly');
    const store = tx.objectStore('offlineSales');
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        const records: OfflineSaleRecord[] = request.result || [];
        // Sort newest first
        records.sort(
          (a, b) => new Date(b.offlineCreatedAt).getTime() - new Date(a.offlineCreatedAt).getTime()
        );
        resolve(records);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async markSaleSynced(idempotencyKey: string, serverData?: any): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('offlineSales', 'readwrite');
    const store = tx.objectStore('offlineSales');
    const req = store.get(idempotencyKey);

    return new Promise((resolve, reject) => {
      req.onsuccess = () => {
        const record: OfflineSaleRecord = req.result;
        if (record) {
          record.syncStatus = 'SYNCED';
          record.syncedAt = new Date().toISOString();
          record.syncError = undefined;
          if (serverData && serverData.id) {
            record.rawInvoice = { ...record.rawInvoice, ...serverData, isOfflineSync: true };
          }
          store.put(record);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async markSaleFailed(idempotencyKey: string, error: string): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('offlineSales', 'readwrite');
    const store = tx.objectStore('offlineSales');
    const req = store.get(idempotencyKey);

    return new Promise((resolve, reject) => {
      req.onsuccess = () => {
        const record: OfflineSaleRecord = req.result;
        if (record) {
          record.syncStatus = 'FAILED';
          record.syncError = error;
          store.put(record);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getPendingCount(): Promise<number> {
    const pending = await this.getPendingOfflineSales();
    return pending.length;
  }

  // -----------------------------------------------------------------
  // CASH SESSION & META STORAGE
  // -----------------------------------------------------------------

  async saveMeta(key: string, value: any): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key, value, updatedAt: Date.now() });

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getMeta(key: string): Promise<any> {
    const db = await this.getDB();
    const tx = db.transaction('meta', 'readonly');
    const req = tx.objectStore('meta').get(key);

    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  async saveOfflineSession(session: any): Promise<void> {
    return this.saveMeta('active_cash_session', session);
  }

  async getOfflineSession(): Promise<any> {
    return this.getMeta('active_cash_session');
  }
}

export const offlineStorage = new OfflineStorageService();
