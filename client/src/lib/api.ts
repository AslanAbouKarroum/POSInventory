import type {
  AdminItem,
  AdminUser,
  PublicCatalogResponse,
  StoreSettings,
} from '../types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }

  return data as T;
}

export const api = {
  // Public catalog
  getPublicCatalog: () => request<PublicCatalogResponse>('/api/catalog'),

  // Auth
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

  // Admin Items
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

  // Admin Store Settings
  getSettings: () => request<{ settings: StoreSettings }>('/api/admin/settings'),

  updateSettings: (settings: StoreSettings) =>
    request<{ settings: StoreSettings }>('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    }),
};
