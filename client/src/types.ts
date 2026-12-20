export type Language = 'en' | 'ar';
export type UserRole = 'super_admin' | 'store_owner';

export interface StoreSettings {
  id?: number;
  slug?: string;
  storeName: string;
  storeNameAr: string;
  storeSubtitle: string;
  storeSubtitleAr: string;
  currencySymbol: string;
  currencyPosition: 'before' | 'after';
  exchangeRates?: Record<string, number>;
  whatsappNumber: string;
  phoneNumber: string;
  defaultLanguage: Language;
  enableOrders?: boolean;
  boxUnitLabel?: string;
  boxUnitLabelAr?: string;
  itemUnitLabel?: string;
  itemUnitLabelAr?: string;
  isActive?: boolean;
}

export interface CatalogItem {
  id: number;
  name: string | null;
  description: string | null;
  pricePerItem: number | null;
  pricePerBox: number | null;
  currency: string | null;
  itemCurrency: string | null;
  boxCurrency: string | null;
  capacity: string | null;
  category: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminItem extends CatalogItem {
  isVisible: boolean;
}

export interface AdminUser {
  id: number;
  username: string;
  role: UserRole;
  storeId: number | null;
  storeSlug: string | null;
  storeName: string | null;
  mustChangePassword: boolean;
}

export interface PublicCatalogResponse {
  settings: StoreSettings;
  categories: string[];
  items: CatalogItem[];
}

export interface StoreOwnerSummary {
  id: number;
  username: string;
}

export interface ManagedStore extends StoreSettings {
  id: number;
  slug: string;
  isActive: boolean;
  owner: StoreOwnerSummary | null;
  itemCount: number;
  visibleItemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformStats {
  totalStores: number;
  activeStores: number;
  inactiveStores: number;
  totalItems: number;
}

export interface OrderSelection {
  boxQty: number;
  itemQty: number;
}

export interface OrderLineItem {
  itemId: number;
  name: string | null;
  capacity: string | null;
  currency: string;
  itemCurrency?: string | null;
  boxCurrency?: string | null;
  pricePerBox: number | null;
  pricePerItem: number | null;
  boxQty: number;
  itemQty: number;
}

export interface StoreOrder {
  id: number;
  customerName: string;
  customerPhone: string;
  customerNote: string;
  items: OrderLineItem[];
  status: 'new' | 'completed';
  createdAt: string;
  updatedAt?: string;
}

export interface LocalRecentOrder {
  orderId: number;
  editToken: string;
  customerName: string;
  customerPhone: string;
  customerNote: string;
  items: OrderLineItem[];
  createdAt: string;
  updatedAt: string;
}
