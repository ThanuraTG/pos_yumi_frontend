import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { CartItem } from '../types';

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
        baseUnitPrice: itemData.baseUnitPrice || itemData.unitPrice / (itemData.baseUnitFactor || 1),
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
    set({
      items: get().items.map((i) =>
        i.cartItemId === cartItemId
          ? {
              ...i,
              quantity: newQty,
              lineTotal:
                newQty * i.unitPrice * (1 - i.discountPercentage / 100)
            }
          : i
      )
    });
  },

  updateItemUnit: (cartItemId, unitName, baseUnitFactor, unitId) => {
    set({
      items: get().items.map((i) => {
        if (i.cartItemId !== cartItemId) return i;
        const singleBasePrice = i.baseUnitPrice || (i.unitPrice / (i.baseUnitFactor || 1));
        const newUnitPrice = singleBasePrice * baseUnitFactor;
        return {
          ...i,
          unitName,
          baseUnitFactor,
          unitId: unitId || undefined,
          baseUnitPrice: singleBasePrice,
          unitPrice: newUnitPrice,
          lineTotal: i.quantity * newUnitPrice * (1 - i.discountPercentage / 100)
        };
      })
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
      customerId: get().customerId
    };
    set({
      heldCarts: [...get().heldCarts, newHold],
      items: [],
      customerId: null,
      customerName: 'Walk-in Customer',
      prescriptionId: null,
      invoiceDiscountAmount: 0,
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
      heldCarts: get().heldCarts.filter((h) => h.id !== id),
      idempotencyKey: uuidv4()
    });
  },

  updateDiscount: (cartItemId, discountPercent) => {
    set({
      items: get().items.map((i) =>
        i.cartItemId === cartItemId
          ? {
              ...i,
              discountPercentage: discountPercent,
              lineTotal:
                i.quantity * i.unitPrice * (1 - discountPercent / 100)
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
  setInvoiceDiscount: (amount) => set({ invoiceDiscountAmount: amount }),
  setTaxRatePercentage: (rate) => set({ taxRatePercentage: rate, taxAmount: 0 }),
  setTaxAmount: (amount) => set({ taxAmount: amount }),
  regenerateIdempotencyKey: () => set({ idempotencyKey: uuidv4() }),

  getSubtotal: () => get().items.reduce((sum, item) => sum + item.lineTotal, 0),
  getTaxAmount: () => {
    if (get().taxAmount > 0) return get().taxAmount;
    const taxableBase = Math.max(0, get().getSubtotal() - get().invoiceDiscountAmount);
    return (taxableBase * (get().taxRatePercentage || 0)) / 100;
  },
  getGrandTotal: () =>
    Math.max(
      0,
      get().getSubtotal() - get().invoiceDiscountAmount + get().getTaxAmount()
    ),
  getTotalItemsCount: () =>
    get().items.reduce((sum, item) => sum + item.quantity, 0)
}));

