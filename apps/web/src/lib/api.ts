import type {
  AISearchResponse,
  AgentSummary,
  DeveloperSummary,
  LocationZone,
  PaginatedResponse,
  ProjectSummary,
  PropertyDetail,
  PropertySummary,
  UserProfile,
  ValuationResponse,
} from '@estora/shared-types';
import { useAuthStore } from './stores';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || '/api/v1';

/**
 * Resolves the API URL for both browser clients (same-origin `/api/v1` via Vercel
 * rewrites, or `NEXT_PUBLIC_API_URL` if set) and server functions (runtime Vercel
 * service binding `process.env.API_URL` -> `/api/v1/...`).
 */
export function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (typeof window === 'undefined' && process.env.API_URL) {
    return new URL(`api/v1${normalizedPath}`, process.env.API_URL).toString();
  }

  return `${API_BASE_URL}${normalizedPath}`;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const token =
    options.token !== undefined
      ? options.token
      : typeof window !== 'undefined'
        ? useAuthStore.getState().accessToken
        : null;

  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = 'API_ERROR';
    let details: unknown;
    try {
      const json = await res.json();
      if (json?.error) {
        message = json.error.message || message;
        code = json.error.code || code;
        details = json.error.details;
      } else if (json?.detail) {
        message = typeof json.detail === 'string' ? json.detail : message;
      }
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(message, res.status, code, details);
  }

  return res.json() as Promise<T>;
}

export interface PropertyQueryParams {
  q?: string;
  city?: string;
  area?: string;
  compound?: string;
  purpose?: string;
  property_type?: string;
  min_price?: number;
  max_price?: number;
  min_bedrooms?: number;
  min_bathrooms?: number;
  min_area?: number;
  max_area?: number;
  finishing_status?: string;
  delivery_year?: number;
  is_furnished?: boolean;
  developer_id?: string;
  payment_plan_type?: string;
  featured_only?: boolean;
  lat?: number;
  lng?: number;
  radius_km?: number;
  sort_by?: string;
  page?: number;
  page_size?: number;
}

export const estoraApi = {
  // Discovery & Catalog
  listProperties: (params: PropertyQueryParams = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v));
      }
    });
    const queryStr = qs.toString();
    return request<PaginatedResponse<PropertySummary>>(
      `/properties${queryStr ? `?${queryStr}` : ''}`,
    );
  },

  getPropertyDetail: (idOrSlug: string) =>
    request<PropertyDetail & { similar_properties?: PropertySummary[] }>(
      `/properties/${encodeURIComponent(idOrSlug)}`,
    ),

  listLocations: () => request<LocationZone[]>('/locations'),
  listProjects: () => request<ProjectSummary[]>('/projects'),
  getProjectDetail: (idOrSlug: string) =>
    request<ProjectSummary & { compounds: unknown[]; units: unknown[] }>(
      `/projects/${encodeURIComponent(idOrSlug)}`,
    ),
  listDevelopers: () => request<DeveloperSummary[]>('/developers'),
  getDeveloperDetail: (idOrSlug: string) =>
    request<DeveloperSummary & { projects: ProjectSummary[] }>(
      `/developers/${encodeURIComponent(idOrSlug)}`,
    ),
  listAgents: () => request<AgentSummary[]>('/agents'),
  getAgentDetail: (id: string) =>
    request<AgentSummary & { listings: PropertySummary[] }>(`/agents/${id}`),

  // Authentication
  login: (email: string, password: string) =>
    request<{ access_token: string; refresh_token: string; user: UserProfile }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    ),

  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    full_name_ar?: string;
    phone?: string;
    role: 'buyer' | 'agent' | 'agency' | 'developer';
    organization_name?: string;
    preferred_locale?: 'en' | 'ar';
  }) =>
    request<{
      access_token: string;
      refresh_token: string;
      user: UserProfile;
      verification_token_preview?: string | null;
    }>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),
  getMe: () => request<UserProfile>('/users/me'),
  updateMe: (payload: Record<string, unknown>) =>
    request<UserProfile>('/users/me', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Buyer Engagement
  listFavorites: () => request<PropertySummary[]>('/favorites'),
  toggleFavorite: (propertyId: string) =>
    request<{ property_id: string; is_favorited: boolean }>(`/favorites/${propertyId}`, {
      method: 'POST',
    }),
  listComparisons: () =>
    request<{ id: string; name: string; properties: PropertyDetail[]; created_at: string }[]>(
      '/comparisons',
    ),
  createComparison: (name: string, propertyIds: string[]) =>
    request<{ id: string }>('/comparisons', {
      method: 'POST',
      body: JSON.stringify({ name, property_ids: propertyIds }),
    }),
  listSavedSearches: () =>
    request<
      {
        id: string;
        name: string;
        filters: Record<string, unknown>;
        alert_enabled: boolean;
        alert_frequency: string;
      }[]
    >('/saved-searches'),
  createSavedSearch: (name: string, filters: Record<string, unknown>) =>
    request<{ id: string }>('/saved-searches', {
      method: 'POST',
      body: JSON.stringify({ name, filters }),
    }),
  deleteSavedSearch: (id: string) =>
    request<{ message: string }>(`/saved-searches/${id}`, { method: 'DELETE' }),

  // Inquiries, Leads & Appointments
  createInquiry: (payload: {
    property_id: string;
    full_name: string;
    email: string;
    phone: string;
    message: string;
    preferred_contact_method: 'phone' | 'whatsapp' | 'email';
  }) =>
    request<{ id: string; lead_id: string }>('/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listMyInquiries: () => request<Record<string, unknown>[]>('/inquiries/mine'),

  scheduleAppointment: (payload: {
    property_id: string;
    client_name: string;
    client_email: string;
    client_phone: string;
    scheduled_at: string;
    duration_minutes?: number;
    viewing_type: 'in_person' | 'video';
    notes?: string;
  }) =>
    request<{ id: string; scheduled_at: string; status: string }>('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listMyAppointments: () => request<Record<string, unknown>[]>('/appointments/mine'),
  cancelAppointment: (id: string) =>
    request<{ id: string; status: string }>(`/appointments/${id}/cancel`, { method: 'PATCH' }),

  // Agent / Developer Portals
  listMyOrgProperties: () => request<PropertySummary[]>('/properties/mine'),
  createProperty: (payload: Record<string, unknown>) =>
    request<PropertyDetail>('/properties', { method: 'POST', body: JSON.stringify(payload) }),
  submitProperty: (id: string) =>
    request<PropertyDetail>(`/properties/${id}/submit`, { method: 'POST' }),
  publishProperty: (id: string) =>
    request<PropertyDetail>(`/properties/${id}/publish`, { method: 'POST' }),
  listLeads: () => request<Record<string, unknown>[]>('/leads'),
  updateLeadStage: (leadId: string, stage: string, notes?: string) =>
    request<{ id: string; stage: string }>(`/leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify({ stage, notes }),
    }),
  getOrgAnalytics: () => request<Record<string, unknown>>('/analytics/organization'),
  createProject: (payload: Record<string, unknown>) =>
    request<ProjectSummary>('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  submitVerification: (payload: {
    entity_type: 'agent' | 'agency' | 'developer';
    document_urls: string[];
    notes?: string;
  }) =>
    request<{ id: string; status: string }>('/admin/verifications/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listSubscriptionPlans: () => request<Record<string, unknown>[]>('/subscriptions/plans'),
  getMySubscription: () => request<Record<string, unknown>>('/subscriptions/me'),

  // Admin Portal
  getPlatformAnalytics: () => request<Record<string, number>>('/analytics/platform'),
  listPendingModeration: () => request<Record<string, unknown>[]>('/admin/moderation/properties'),
  moderateProperty: (id: string, decision: 'approve' | 'reject', notes?: string) =>
    request<{ id: string; status: string }>(`/admin/moderation/properties/${id}`, {
      method: 'POST',
      body: JSON.stringify({ decision, notes }),
    }),
  listVerifications: () => request<Record<string, unknown>[]>('/admin/verifications'),
  decideVerification: (id: string, decision: 'approve' | 'reject', notes?: string) =>
    request<{ id: string; status: string }>(`/admin/verifications/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, notes }),
    }),
  listAdminUsers: () => request<Record<string, unknown>[]>('/admin/users'),
  listAdminOrgs: () => request<Record<string, unknown>[]>('/admin/organizations'),
  listAIUsage: () => request<Record<string, unknown>[]>('/admin/ai-usage'),
  listAuditLogs: () => request<Record<string, unknown>[]>('/admin/audit-logs'),

  // AI Engine
  aiSearch: (query: string, locale: 'en' | 'ar' = 'en') =>
    request<AISearchResponse>('/ai/search', {
      method: 'POST',
      body: JSON.stringify({ query, locale }),
    }),
  aiChat: (payload: {
    message: string;
    conversation_id?: string;
    property_id?: string;
    compare_ids?: string[];
    locale?: 'en' | 'ar';
  }) =>
    request<{
      conversation_id: string;
      reply: string;
      citations: { property_id: string; slug: string; title: string; price_egp: number; url: string }[];
      model_used: string;
      usage_log_id: string;
      latency_ms: number;
    }>('/ai/assistant/chat', { method: 'POST', body: JSON.stringify(payload) }),
  listAIConversations: () => request<Record<string, unknown>[]>('/ai/conversations'),
  aiValuation: (payload: {
    city: string;
    area_name?: string;
    property_type: string;
    area_sqm: number;
    bedrooms: number;
    finishing_status: string;
    building_age_years?: number;
  }) =>
    request<ValuationResponse>('/ai/valuation', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiAnalyzeListing: (payload: {
    raw_notes: string;
    city?: string;
    price_egp?: number;
    area_sqm?: number;
    property_type?: string;
  }) =>
    request<{
      requires_human_review: boolean;
      suggested_title: string;
      suggested_description: string;
      suggested_description_ar: string;
      extracted_attributes: Record<string, unknown>;
      missing_fields: string[];
      suggested_tags: string[];
      possible_duplicates: Record<string, unknown>[];
    }>('/ai/listing-assistant/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
