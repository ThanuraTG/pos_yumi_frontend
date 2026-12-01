import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { CartItem } from '../types';
import { toast } from './useToastStore';

interface CartStore {
  items: CartItem[];
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerCode: string | null;
  hasWhatsapp: boolean;
  prescriptionId: string | null;
  invoiceDiscountAmount: number;
  taxAmount: number;
  taxRatePercentage: number;
  idempotencyKey: string;
  heldCarts: Array<{
    id: string;
    heldAt: string;
    items: CartItem[];
    customerName: string;
    customerId: string | null;
    customerPhone: string | null;
    customerCode: string | null;
    hasWhatsapp: boolean;
    prescriptionId: string | null;
    invoiceDiscountAmount: number;
    taxAmount: number;
    taxRatePercentage: number;
  }>;

  // Actions
  addItem: (itemData: Omit<CartItem, 'cartItemId' | 'lineTotal'>) => void;
  updateQuantity: (cartItemId: string, newQty: number) => void;
  updateDiscount: (cartItemId: string, discountPercent: number) => void;
  updateItemUnit: (cartItemId: string, unitName: string, baseUnitFactor: number, unitId?: string) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  holdCurrentCart: () => void;
  recallCart: (id: string) => void;
  setCustomer: (
    id: string | null,
    name: string,
    phone?: string | null,
    customerCode?: string | null,
    hasWhatsapp?: boolean
  ) => void;
  setPrescription: (id: string | null) => void;
  setInvoiceDiscount: (amount: number) => void;
  setTaxRatePercentage: (rate: number) => void;
  setTaxAmount: (amount: number) => void;
  regenerateIdempotencyKey: () => void;

  // Computed Getters
  getSubtotal: () => number;
  getTaxAmount: () => number;
  getGrandTotal: () => number;
  getTotalItemsCount: () => number;
}

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],
  customerId: null,
  customerName: 'Walk-in Customer',
  customerPhone: null,
  customerCode: null,
  hasWhatsapp: false,
  prescriptionId: null,
  invoiceDiscountAmount: 0,
  taxAmount: 0,
  taxRatePercentage: 0,
  idempotencyKey: uuidv4(),
  heldCarts: [],

  addItem: (itemData) => {
    const factor = itemData.baseUnitFactor || 1;
    const requestedBase = itemData.quantity * factor;
    const availableBase = Number(itemData.availableStock || 0);
    const usedBaseInBatch = get()
      .items.filter((i) => i.batchId === itemData.batchId)
      .reduce((sum, i) => sum + i.quantity * (i.baseUnitFactor || 1), 0);

    if (availableBase <= 0 || usedBaseInBatch + requestedBase > availableBase) {
      const remainingUnits = Math.max(0, Math.floor((availableBase - usedBaseInBatch) / factor));
      toast.warning(
        `Insufficient stock in batch ${itemData.batchNumber}. Remaining: ${remainingUnits} ${itemData.unitName}.`,
        'Stock Limit Reached'
      );
      return;
    }

    const lineTotal =
      itemData.quantity *
      itemData.unitPrice *
      (1 - (itemData.discountPercentage || 0) / 100);

    const existingIndex = get().items.findIndex(
      (i) => i.batchId === itemData.batchId && i.unitName === itemData.unitName
    );

    if (existingIndex > -1) {
      const updatedItems = [...get().items];
      const existing = updatedItems[existingIndex];
      const updatedQty = existing.quantity + itemData.quantity;
      updatedItems[existingIndex] = {
        ...existing,
        quantity: updatedQty,
        lineTotal:
          updatedQty * existing.unitPrice * (1 - existing.discountPercentage / 100)
      };
      set({ items: updatedItems });
    } else {
      const newItem: CartItem = {
        ...itemData,
        baseUnitPrice: itemData.baseUnitPrice ?? itemData.unitPrice / factor,
        cartItemId: uuidv4(),
        lineTotal
      };
      set({ items: [...get().items, newItem] });
    }
  },

  updateQuantity: (cartItemId, newQty) => {
    if (newQty <= 0) {
      get().removeItem(cartItemId);
      return;
    }
    const target = get().items.find((i) => i.cartItemId === cartItemId);
    if (!target) return;

    const factor = target.baseUnitFactor || 1;
    const availableBase = Number(target.availableStock || 0);
    const otherUsedBase = get()
      .items.filter((i) => i.batchId === target.batchId && i.cartItemId !== cartItemId)
      .reduce((sum, i) => sum + i.quantity * (i.baseUnitFactor || 1), 0);
    const maxUnitsForRow = Math.max(1, Math.floor((availableBase - otherUsedBase) / factor));

    const safeQty = availableBase > 0 ? Math.min(newQty, maxUnitsForRow) : newQty;
    if (availableBase > 0 && newQty > maxUnitsForRow) {
      toast.warning(
        `Max available in batch ${target.batchNumber} is ${maxUnitsForRow} ${target.unitName}.`,
        'Stock Limit Reached'
      );
    }

    set({
      items: get().items.map((i) =>
        i.cartItemId === cartItemId
          ? {
              ...i,
              quantity: safeQty,
              lineTotal:
                safeQty * i.unitPrice * (1 - i.discountPercentage / 100)
            }
          : i
      )
    });
  },

  updateItemUnit: (cartItemId, unitName, baseUnitFactor, unitId) => {
    const currentItems = get().items;
    const target = currentItems.find((i) => i.cartItemId === cartItemId);
    if (!target) return;

    const availableBase = Number(target.availableStock || 0);
    const otherUsedBase = currentItems
      .filter((i) => i.batchId === target.batchId && i.cartItemId !== cartItemId)
      .reduce((sum, i) => sum + i.quantity * (i.baseUnitFactor || 1), 0);
    const maxUnits = Math.floor((availableBase - otherUsedBase) / (baseUnitFactor || 1));

    if (availableBase > 0 && target.quantity > maxUnits) {
      if (maxUnits <= 0) {
        toast.warning(
          `Not enough stock in batch ${target.batchNumber} for 1 ${unitName} (needs ${baseUnitFactor} base units).`,
          'Insufficient Stock'
        );
        return;
      }
      toast.warning(
        `Adjusted quantity to ${maxUnits} ${unitName} to match available stock.`,
        'Stock Cap Applied'
      );
    }

    const nextQty = availableBase > 0 ? Math.min(target.quantity, Math.max(1, maxUnits)) : target.quantity;
    const singleBasePrice = target.baseUnitPrice ?? target.unitPrice / (target.baseUnitFactor || 1);
    const newUnitPrice = singleBasePrice * baseUnitFactor;

    const duplicateTarget = currentItems.find(
      (i) => i.cartItemId !== cartItemId && i.batchId === target.batchId && i.unitName === unitName
    );

    if (duplicateTarget) {
      const mergedQty = duplicateTarget.quantity + nextQty;
      set({
        items: currentItems
          .filter((i) => i.cartItemId !== cartItemId)
          .map((i) =>
            i.cartItemId === duplicateTarget.cartItemId
              ? {
                  ...i,
                  quantity: mergedQty,
                  lineTotal: mergedQty * i.unitPrice * (1 - i.discountPercentage / 100)
                }
              : i
          )
      });
      return;
    }

    set({
      items: currentItems.map((i) =>
        i.cartItemId === cartItemId
          ? {
              ...i,
              unitName,
              baseUnitFactor,
              unitId: unitId || undefined,
              baseUnitPrice: singleBasePrice,
              unitPrice: newUnitPrice,
              quantity: nextQty,
              lineTotal: nextQty * newUnitPrice * (1 - i.discountPercentage / 100)
            }
          : i
      )
    });
  },

  holdCurrentCart: () => {
    const currentItems = get().items;
    if (currentItems.length === 0) return;
    const newHold = {
      id: uuidv4(),
      heldAt: new Date().toISOString(),
      items: [...currentItems],
      customerName: get().customerName,
      customerId: get().customerId,
      customerPhone: get().customerPhone,
      customerCode: get().customerCode,
      hasWhatsapp: get().hasWhatsapp,
      prescriptionId: get().prescriptionId,
      invoiceDiscountAmount: get().invoiceDiscountAmount,
      taxAmount: get().taxAmount,
      taxRatePercentage: get().taxRatePercentage
    };
    set({
      heldCarts: [...get().heldCarts, newHold],
      items: [],
      customerId: null,
      customerName: 'Walk-in Customer',
      customerPhone: null,
      customerCode: null,
      hasWhatsapp: false,
      prescriptionId: null,
      invoiceDiscountAmount: 0,
      taxAmount: 0,
      taxRatePercentage: 0,
      idempotencyKey: uuidv4()
    });
  },

  recallCart: (id) => {
    const target = get().heldCarts.find((h) => h.id === id);
    if (!target) return;
    set({
      items: target.items,
      customerId: target.customerId,
      customerName: target.customerName,
      customerPhone: target.customerPhone ?? null,
      customerCode: target.customerCode ?? null,
      hasWhatsapp: target.hasWhatsapp ?? false,
      prescriptionId: target.prescriptionId ?? null,
      invoiceDiscountAmount: target.invoiceDiscountAmount ?? 0,
      taxAmount: target.taxAmount ?? 0,
      taxRatePercentage: target.taxRatePercentage ?? 0,
      heldCarts: get().heldCarts.filter((h) => h.id !== id),
      idempotencyKey: uuidv4()
    });
  },

  updateDiscount: (cartItemId, discountPercent) => {
    const safeDiscount = Math.min(100, Math.max(0, Number(discountPercent) || 0));
    set({
      items: get().items.map((i) =>
        i.cartItemId === cartItemId
          ? {
              ...i,
              discountPercentage: safeDiscount,
              lineTotal:
                i.quantity * i.unitPrice * (1 - safeDiscount / 100)
            }
          : i
      )
    });
  },

  removeItem: (cartItemId) => {
    set({ items: get().items.filter((i) => i.cartItemId !== cartItemId) });
  },

  clearCart: () => {
    set({
      items: [],
      customerId: null,
      customerName: 'Walk-in Customer',
      customerPhone: null,
      customerCode: null,
      hasWhatsapp: false,
      prescriptionId: null,
      invoiceDiscountAmount: 0,
      taxAmount: 0,
      taxRatePercentage: 0,
      idempotencyKey: uuidv4()
    });
  },

  setCustomer: (id, name, phone = null, customerCode = null, hasWhatsapp = false) =>
    set({
      customerId: id,
      customerName: name,
      customerPhone: phone,
      customerCode: customerCode,
      hasWhatsapp: hasWhatsapp
    }),
  setPrescription: (id) => set({ prescriptionId: id }),
  setInvoiceDiscount: (amount) => set({ invoiceDiscountAmount: Math.max(0, Number(amount) || 0) }),
  setTaxRatePercentage: (rate) => set({ taxRatePercentage: Math.max(0, Number(rate) || 0), taxAmount: 0 }),
  setTaxAmount: (amount) => set({ taxAmount: Math.max(0, Number(amount) || 0) }),
  regenerateIdempotencyKey: () => set({ idempotencyKey: uuidv4() }),

  getSubtotal: () => get().items.reduce((sum, item) => sum + item.lineTotal, 0),
  getTaxAmount: () => {
    const rate = get().taxRatePercentage || 0;
    if (rate > 0) {
      const taxableBase = Math.max(0, get().getSubtotal() - get().invoiceDiscountAmount);
      return (taxableBase * rate) / 100;
    }
    return Math.max(0, get().taxAmount || 0);
  },
  getGrandTotal: () =>
    Math.max(
      0,
      get().getSubtotal() - get().invoiceDiscountAmount + get().getTaxAmount()
    ),
  getTotalItemsCount: () =>
    get().items.reduce((sum, item) => sum + item.quantity, 0)
}));

