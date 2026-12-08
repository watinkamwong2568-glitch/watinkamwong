import type { Timestamp } from 'firebase/firestore';

export type MemberRole = 'owner' | 'manager' | 'staff';

export type MovementType = 'INITIAL' | 'IN' | 'OUT' | 'ADJUST';

export type StockStatus = 'normal' | 'low' | 'out';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  activeStoreId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Store {
  id: string;
  name: string;
  branchCode: string;
  ownerId: string;
  inviteCode: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StoreMember {
  id: string;
  uid: string;
  displayName: string;
  role: MemberRole;
  joinedAt?: Timestamp;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  location: string;
  supplier: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProductInput {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  location: string;
  supplier: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  type: MovementType;
  delta: number;
  previousQuantity: number;
  newQuantity: number;
  reference: string;
  note: string;
  performedByUid: string;
  performedByName: string;
  createdAt?: Timestamp;
}

export function getStockStatus(product: Pick<Product, 'quantity' | 'minStock'>): StockStatus {
  if (product.quantity <= 0) return 'out';
  if (product.quantity <= product.minStock) return 'low';
  return 'normal';
}

export function formatCurrencyTHB(value: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('th-TH').format(value);
}
