import type {
  AdminItem,
  AdminUser,
  Language,
  ManagedStore,
  PlatformStats,
  PublicCatalogResponse,
  StoreOrder,
  StoreSettings,
} from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed (${response.status})`,
      response.status
    );
  }

  return data as T;
}

export interface StoreUpsertPayload {
  storeName: string;
  storeNameAr: string;
  slug: string;
  ownerUsername: string;
  ownerPassword: string;
  currencySymbol: string;
  currencyPosition: 'before' | 'after';
  whatsappNumber: string;
  phoneNumber: string;
  defaultLanguage: Language;
  isActive?: boolean;
}

export const api = {
  // Public store catalog by slug
  getPublicCatalog: (slug: string) =>
    request<PublicCatalogResponse>(`/api/catalog/${encodeURIComponent(slug)}`),

  submitPublicOrder: (
    slug: string,
    payload: {
      customerName: string;
      customerPhone: string;
      customerNote: string;
      items: Array<{ itemId: number; boxQty: number; itemQty: number }>;
    }
  ) =>
    request<{ order: StoreOrder; editToken: string }>(
      `/api/catalog/${encodeURIComponent(slug)}/orders`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    ),

  updatePublicOrder: (
    slug: string,
    orderId: number,
    payload: {
      editToken: string;
      customerName: string;
      customerPhone: string;
      customerNote: string;
      items: Array<{ itemId: number; boxQty: number; itemQty: number }>;
    }
  ) =>
    request<{ order: StoreOrder }>(
      `/api/catalog/${encodeURIComponent(slug)}/orders/${orderId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    ),

  // Unified Auth (Super Admin & Store Owners)
  getMe: () => request<{ authenticated: boolean; admin: AdminUser | null }>('/api/auth/me'),

  login: (username: string, password: string) =>
    request<{ authenticated: boolean; admin: AdminUser }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  updateCredentials: (payload: {
    currentPassword: string;
    newUsername: string;
    newPassword: string;
  }) =>
    request<{ ok: boolean; admin: AdminUser }>('/api/auth/credentials', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Store Owner Items (strictly scoped to logged-in store)
  getAdminItems: () =>
    request<{ items: AdminItem[]; categories: string[] }>('/api/admin/items'),

  createItem: (formData: FormData) =>
    request<{ item: AdminItem }>('/api/admin/items', {
      method: 'POST',
      body: formData,
    }),

  updateItem: (id: number, formData: FormData) =>
    request<{ item: AdminItem }>(`/api/admin/items/${id}`, {
      method: 'PUT',
      body: formData,
    }),

  toggleItemVisibility: (id: number, isVisible: boolean) =>
    request<{ item: AdminItem }>(`/api/admin/items/${id}/visibility`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isVisible }),
    }),

  deleteItem: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/items/${id}`, {
      method: 'DELETE',
    }),

  // Store Owner Settings
  getSettings: () => request<{ settings: StoreSettings }>('/api/admin/settings'),

  updateSettings: (settings: StoreSettings) =>
    request<{ settings: StoreSettings }>('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    }),

  // Store Owner Incoming Orders
  getAdminOrders: () =>
    request<{ orders: StoreOrder[]; newCount: number }>('/api/admin/orders'),

  updateOrderStatus: (id: number, status: 'new' | 'completed') =>
    request<{ order: StoreOrder }>(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  deleteOrder: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/orders/${id}`, {
      method: 'DELETE',
    }),

  // Super Admin Store & Owner Management
  getSuperAdminStores: () =>
    request<{ stats: PlatformStats; stores: ManagedStore[] }>('/api/super-admin/stores'),

  createStore: (payload: StoreUpsertPayload) =>
    request<{ store: ManagedStore }>('/api/super-admin/stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateStore: (id: number, payload: StoreUpsertPayload) =>
    request<{ store: ManagedStore }>(`/api/super-admin/stores/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  toggleStoreStatus: (id: number, isActive: boolean) =>
    request<{ store: StoreSettings }>(`/api/super-admin/stores/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    }),

  deleteStore: (id: number) =>
    request<{ ok: boolean }>(`/api/super-admin/stores/${id}`, {
      method: 'DELETE',
    }),
};
