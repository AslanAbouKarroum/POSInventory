export type Language = 'en' | 'ar';

export interface StoreSettings {
  storeName: string;
  storeNameAr: string;
  storeSubtitle: string;
  storeSubtitleAr: string;
  currencySymbol: string;
  currencyPosition: 'before' | 'after';
  whatsappNumber: string;
  phoneNumber: string;
  defaultLanguage: Language;
}

export interface CatalogItem {
  id: number;
  name: string | null;
  description: string | null;
  pricePerItem: number | null;
  pricePerBox: number | null;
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
  mustChangePassword: boolean;
}

export interface PublicCatalogResponse {
  settings: StoreSettings;
  categories: string[];
  items: CatalogItem[];
}
