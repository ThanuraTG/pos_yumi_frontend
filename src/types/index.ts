export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
  permissions: string[];
}

export interface MedicineUnit {
  id: string;
  unitName: string;
  baseUnitFactor: number;
  barcode?: string;
  isSellable: boolean;
}

export interface MedicineBatch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  costPrice: number;
  sellingPrice: number;
  quantityOnHand: number;
  status: 'ACTIVE' | 'NEAR_EXPIRY' | 'EXPIRED' | 'QUARANTINED';
}

export interface Medicine {
  id: string;
  name: string;
  brandName: string;
  skuCode: string;
  barcode?: string;
  strength: string;
  dosageForm: string;
  baseUnit: string;
  prescriptionRequired: boolean;
  isNarcotic: boolean;
  reorderLevel: number;
  storageCondition?: string;
  isActive: boolean;
  units?: MedicineUnit[];
  batches?: MedicineBatch[];
}

export interface CartItem {
  cartItemId: string;
  medicineId: string;
  medicineName: string;
  brandName: string;
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  availableStock?: number;
  prescriptionRequired?: boolean;
  unitId?: string;
  unitName: string;
  baseUnitFactor: number;
  baseUnitPrice?: number;
  availableUnits?: MedicineUnit[];
  unitPrice: number;
  unitCost: number;
  discountPercentage: number;
  lineTotal: number;
}

export interface CashSession {
  id: string;
  userId: string;
  openingFloat: number;
  closingAmount?: number;
  expectedAmount?: number;
  variance?: number;
  currentDrawerCash?: number;
  totalSales?: number;
  totalCashSales?: number;
  totalCardSales?: number;
  totalBankSales?: number;
  totalCashRefunds?: number;
  totalExpenses?: number;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt?: string;
  user?: {
    id: string;
    fullName: string;
    username: string;
  };
}

