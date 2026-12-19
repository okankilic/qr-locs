import { supabase } from '../lib/supabase';
import { apiUrl } from '../lib/api';
import type { AppRole, CatalogVenueRow, VenueStatus } from '../types/dining';

export interface StaffMe {
  id: string;
  email: string;
  role: Exclude<AppRole, 'user'>;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  role: AppRole;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
  suspended: boolean;
  venues: number;
  visits: number;
}

export interface AuditEntry {
  id: number;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

/** Editable catalog fields, as sent to POST/PATCH /api/admin/venues. */
export type VenueInput = Pick<
  CatalogVenueRow,
  | 'qr_payload'
  | 'name'
  | 'type'
  | 'cuisine'
  | 'menu_url'
  | 'price_tier'
  | 'flavor_profile'
  | 'vibe'
  | 'signature_items'
  | 'featured'
> & {
  location: { lat: number; lng: number; address: string; district: string; city: string };
  hero_image: string;
};

export class AdminApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** fetch() against /api/admin with the current session's bearer token; throws AdminApiError on non-2xx. */
export async function adminFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AdminApiError(401, 'Not signed in');

  const res = await fetch(apiUrl(`/api/admin${path}`), {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new AdminApiError(res.status, body.error || `Request failed (${res.status})`);
  return body as T;
}

const qs = (params: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const adminApi = {
  me: () => adminFetch<StaffMe>('/me'),

  venueCounts: () => adminFetch<Record<VenueStatus, number>>('/venues/counts'),
  venues: (params: { status?: VenueStatus; q?: string; page?: number }) =>
    adminFetch<Paged<CatalogVenueRow>>(`/venues${qs(params)}`),
  createVenue: (input: VenueInput & { status?: VenueStatus }) =>
    adminFetch<CatalogVenueRow>('/venues', { method: 'POST', body: input }),
  updateVenue: (id: string, input: Partial<VenueInput>) =>
    adminFetch<CatalogVenueRow>(`/venues/${id}`, { method: 'PATCH', body: input }),
  reviewVenue: (id: string, decision: 'approve' | 'reject', edits?: Partial<VenueInput>) =>
    adminFetch<CatalogVenueRow>(`/venues/${id}/review`, { method: 'POST', body: { decision, edits } }),
  deleteVenue: (id: string) => adminFetch<void>(`/venues/${id}`, { method: 'DELETE' }),

  users: (params: { q?: string; role?: AppRole; page?: number }) => adminFetch<Paged<AdminUser>>(`/users${qs(params)}`),
  setRole: (id: string, role: AppRole) => adminFetch<{ id: string; role: AppRole }>(`/users/${id}/role`, { method: 'PATCH', body: { role } }),
  setSuspended: (id: string, suspended: boolean) =>
    adminFetch<{ id: string; suspended: boolean }>(`/users/${id}/suspend`, { method: 'POST', body: { suspended } }),

  audit: (page: number) => adminFetch<Paged<AuditEntry>>(`/audit${qs({ page })}`),
};
