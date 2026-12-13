import type { Room } from './types';

const BASE = import.meta.env.VITE_API_BASE ?? '';
const TOKEN_KEY = 'lol.admin.token';

export type TabConfig = {
  id: string;
  label: string;
  icon?: string;
  enabled?: boolean;
  order?: number;
};

export type SubcategoryConfig = { id: string; name: string };

export type CategoryConfig = {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  subcategories?: SubcategoryConfig[];
};

export type GiftCategoryConfig = { id: string; name: string; icon?: string; order?: number };

export type GiftConfig = {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  category: string;
  effect?: string;
  order?: number;
};

export type TierConfig = {
  id: string;
  name: string;
  badge: string;
  color?: string;
  order?: number;
  price?: number;
  benefits?: string[];
};

export type EffectConfig = { id: string; name: string; type: string; json?: Record<string, unknown> };

export type EntryEffectConfig = { id: string; name: string; type: string; json?: Record<string, unknown> };

export type AppConfig = {
  tabs: TabConfig[];
  categories: CategoryConfig[];
  giftCategories: GiftCategoryConfig[];
  gifts: GiftConfig[];
  tiers: TierConfig[];
  effects: EffectConfig[];
  entryEffects: EntryEffectConfig[];
};

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  roleLabel?: string;
  orgId?: string | null;
  orgType?: string | null;
  createdAt?: number;
};

export type Organization = {
  id: string;
  name: string;
  type?: string;
  region?: string | null;
  contact?: string | null;
  ownerId?: string | null;
  createdAt?: number;
};

export type OrgSection = { type: string; items: Organization[] };

export type AdminMember = {
  userId: string;
  coins: number;
  giftsReceived: number;
  roomsJoined: number;
  tierId?: string;
};

export type AdminOverview = {
  user: AdminUser;
  counts: Record<string, number>;
};

export type AdminScope = {
  user: AdminUser;
  org: Organization | null;
  members: AdminUser[];
};

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable in private contexts.
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${BASE}${path}`, { ...init, headers });
  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) throw new Error(payload?.error ?? `Request failed (${response.status})`);
  return payload as T;
}

export function login(email: string, password: string): Promise<{ token: string; user: AdminUser }> {
  return request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export function logout(): Promise<{ ok: boolean }> {
  const token = getToken();
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }).finally(() => {
    if (token) setToken(null);
  });
}

export function me(): Promise<{ user: AdminUser }> {
  return request('/api/auth/me');
}

export function getConfig(): Promise<AppConfig> {
  return request('/api/config');
}

export function getOverview(): Promise<AdminOverview> {
  return request('/api/admin/overview');
}

export function getScope(): Promise<AdminScope> {
  return request('/api/admin/scope');
}

export function getUsers(): Promise<AdminUser[]> {
  return request('/api/admin/users');
}

export function createUser(input: {
  email: string;
  name?: string;
  role: string;
  password: string;
  orgId?: string | null;
}): Promise<{ user: AdminUser }> {
  return request('/api/admin/users', { method: 'POST', body: JSON.stringify(input) });
}

export function updateUser(id: string, patch: Record<string, unknown>): Promise<{ user: AdminUser }> {
  return request(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export function deleteUser(id: string): Promise<{ ok: boolean }> {
  return request(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getOrganizations(): Promise<OrgSection[]> {
  return request('/api/admin/organizations');
}

export function createOrganization(input: {
  type: string;
  name: string;
  region?: string;
  contact?: string;
  ownerId?: string;
}): Promise<Organization> {
  return request('/api/admin/organizations', { method: 'POST', body: JSON.stringify(input) });
}

export function updateOrganization(type: string, id: string, patch: Record<string, unknown>): Promise<Organization> {
  return request(`/api/admin/organizations/${type}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function deleteOrganization(type: string, id: string): Promise<{ ok: boolean }> {
  return request(`/api/admin/organizations/${type}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getMembers(): Promise<AdminMember[]> {
  return request('/api/admin/members');
}

export function setMemberTier(userId: string, tierId: string): Promise<{ ok: boolean; tierId: string }> {
  return request(`/api/admin/members/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ tierId }),
  });
}

export function getSection(section: string): Promise<unknown[]> {
  return request(`/api/admin/${section}`);
}

export function createSectionItem(section: string, item: Record<string, unknown>): Promise<unknown> {
  return request(`/api/admin/${section}`, { method: 'POST', body: JSON.stringify(item) });
}

export function updateSectionItem(section: string, id: string, patch: Record<string, unknown>): Promise<unknown> {
  return request(`/api/admin/${section}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(patch) });
}

export function deleteSectionItem(section: string, id: string): Promise<{ ok: boolean }> {
  return request(`/api/admin/${section}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// Aliased exports used by the admin console components.
export const adminClearToken = () => setToken(null);
export const adminSetToken = setToken;
export const adminLogin = login;
export const adminLogout = logout;
export const adminMe = me;
export const adminGetConfig = getConfig;
export const adminGetOverview = getOverview;
export const adminGetScope = getScope;
export const adminGetUsers = getUsers;
export const adminGetOrganizations = getOrganizations;
export const adminGetMembers = getMembers;
export const adminCreateUser = createUser;
export const adminUpdateUser = updateUser;
export const adminDeleteUser = deleteUser;
export const adminCreateOrganization = createOrganization;
export const adminUpdateOrganization = updateOrganization;
export const adminDeleteOrganization = deleteOrganization;
export const adminSetMemberTier = setMemberTier;
export const adminGetSection = getSection;
export const adminCreateItem = createSectionItem;
export const adminUpdateItem = updateSectionItem;
export const adminDeleteItem = deleteSectionItem;
