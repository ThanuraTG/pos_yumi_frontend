import { useState, useEffect, useCallback } from 'react';
import { offlineStorage, OfflineSaleRecord } from './offlineStorage';
import { apiClient } from '../api.client';
import { ENV } from '../../config/env';

export const OFFLINE_SYNC_EVENT = 'pharmasys:offline-synced';

export interface SyncResult {
  idempotencyKey: string;
  invoiceNumber: string;
  success: boolean;
  error?: string;
}

class OfflineSyncService {
  private isOnlineStatus: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private isSyncingNow: boolean = false;
  private listeners: Array<() => void> = [];
  private pendingCountCache: number = 0;
  private lastSyncTimestamp: Date | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnlineStatus = true;
        this.notifyListeners();
        // Automatically sync pending sales when connection restores (only if logged in)
        if (localStorage.getItem('auth_token')) {
          this.syncPendingSales().catch(console.error);
        }
      });

      window.addEventListener('offline', () => {
        this.isOnlineStatus = false;
        this.notifyListeners();
      });

      // Periodic check according to configured interval if online and authenticated
      setInterval(() => {
        this.refreshPendingCount();
        if (
          this.isOnlineStatus &&
          this.pendingCountCache > 0 &&
          !this.isSyncingNow &&
          Boolean(localStorage.getItem('auth_token'))
        ) {
          this.syncPendingSales().catch(console.error);
        }
      }, ENV.OFFLINE_SYNC_INTERVAL_MS);

      // Initial count refresh
      this.refreshPendingCount();
    }
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((l) => l());
  }

  public isOnline(): boolean {
    return this.isOnlineStatus;
  }

  public getPendingCount(): number {
    return this.pendingCountCache;
  }

  public isSyncing(): boolean {
    return this.isSyncingNow;
  }

  public getLastSyncTime(): Date | null {
    return this.lastSyncTimestamp;
  }

  public async refreshPendingCount(): Promise<number> {
    try {
      this.pendingCountCache = await offlineStorage.getPendingCount();
      this.notifyListeners();
      return this.pendingCountCache;
    } catch {
      return this.pendingCountCache;
    }
  }

  /**
   * Synchronize all pending offline sales to the server
   */
  public async syncPendingSales(): Promise<{ total: number; synced: number; failed: number }> {
    if (this.isSyncingNow) {
      return { total: this.pendingCountCache, synced: 0, failed: 0 };
    }

    const pending = await offlineStorage.getPendingOfflineSales();
    if (pending.length === 0) {
      this.pendingCountCache = 0;
      this.notifyListeners();
      return { total: 0, synced: 0, failed: 0 };
    }

    this.isSyncingNow = true;
    this.notifyListeners();

    let syncedCount = 0;
    let failedCount = 0;

    try {
      // First try batch sync endpoint
      try {
        const payload = {
          sales: pending.map((sale) => ({
            idempotencyKey: sale.idempotencyKey,
            invoiceNumber: sale.invoiceNumber,
            offlineCreatedAt: sale.offlineCreatedAt,
            isOfflineSync: true,
            customerId: sale.customerId || undefined,
            prescriptionId: sale.prescriptionId || undefined,
            items: sale.items.map((i) => ({
              batchId: i.batchId,
              unitId: i.unitId || undefined,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              discountAmount: i.discountAmount || 0
            })),
            payments: sale.payments,
            discountAmount: sale.discountAmount,
            taxAmount: sale.taxAmount,
            amountPaid: sale.amountPaid
          }))
        };

        const batchRes: any = await apiClient.post('/sales/sync-offline', payload);
        if (batchRes && Array.isArray(batchRes.results)) {
          for (const res of batchRes.results) {
            if (res.success) {
              await offlineStorage.markSaleSynced(res.idempotencyKey, res.sale);
              syncedCount++;
            } else {
              await offlineStorage.markSaleFailed(res.idempotencyKey, res.error || 'Sync failed');
              failedCount++;
            }
          }
        } else {
          throw new Error('Unexpected batch sync response format; falling back to individual checkout');
        }
      } catch (batchErr: any) {
        // Fallback to sequential individual checkout sync if batch endpoint failed
        for (const sale of pending) {
          try {
            const singlePayload = {
              idempotencyKey: sale.idempotencyKey,
              invoiceNumber: sale.invoiceNumber,
              offlineCreatedAt: sale.offlineCreatedAt,
              isOfflineSync: true,
              customerId: sale.customerId || undefined,
              prescriptionId: sale.prescriptionId || undefined,
              items: sale.items.map((i) => ({
                batchId: i.batchId,
                unitId: i.unitId || undefined,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
                discountAmount: i.discountAmount || 0
              })),
              payments: sale.payments,
              discountAmount: sale.discountAmount,
              taxAmount: sale.taxAmount,
              amountPaid: sale.amountPaid
            };

            const invoice = await apiClient.post('/sales/checkout', singlePayload);
            await offlineStorage.markSaleSynced(sale.idempotencyKey, invoice);
            syncedCount++;
          } catch (singleErr: any) {
            await offlineStorage.markSaleFailed(
              sale.idempotencyKey,
              singleErr.message || 'Sync failed'
            );
            failedCount++;
          }
        }
      }

      this.lastSyncTimestamp = new Date();
    } finally {
      this.isSyncingNow = false;
      await this.refreshPendingCount();

      // Dispatch global sync event for React components to refresh lists
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(OFFLINE_SYNC_EVENT, {
            detail: { syncedCount, failedCount, timestamp: Date.now() }
          })
        );
      }
    }

    return { total: pending.length, synced: syncedCount, failed: failedCount };
  }
}

export const offlineSyncService = new OfflineSyncService();

/**
 * React hook to observe offline status, pending sync count, and trigger manual sync
 */
export function useOfflineSync() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const unsubscribe = offlineSyncService.subscribe(() => {
      setTick((t) => t + 1);
    });
    offlineSyncService.refreshPendingCount();
    return () => unsubscribe();
  }, []);

  const syncNow = useCallback(async () => {
    return await offlineSyncService.syncPendingSales();
  }, []);

  return {
    isOnline: offlineSyncService.isOnline(),
    pendingCount: offlineSyncService.getPendingCount(),
    isSyncing: offlineSyncService.isSyncing(),
    lastSyncTime: offlineSyncService.getLastSyncTime(),
    syncNow
  };
}
