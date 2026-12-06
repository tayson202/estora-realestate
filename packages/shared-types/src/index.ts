export type Locale = 'en' | 'ar';

export type UserRole = 'buyer' | 'agent' | 'agency' | 'developer' | 'admin';

export type OrganizationType = 'agency' | 'developer';

export type PropertyPurpose = 'buy' | 'rent' | 'commercial';

export type PropertyType =
  | 'villa'
  | 'penthouse'
  | 'apartment'
  | 'duplex'
  | 'townhouse'
  | 'twin_house'
  | 'chalet'
  | 'commercial_suite'
  | 'office';

export type FinishingStatus =
  | 'core_and_shell'
  | 'semi_finished'
  | 'fully_finished'
  | 'furnished';

export type PropertyStatus =
  | 'draft'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'published'
  | 'archived'
  | 'sold'
  | 'rented';

export type PaymentPlanType = 'cash' | 'installments' | 'mortgage_eligible';

export type AppointmentStatus = 'requested' | 'confirmed' | 'completed' | 'cancelled';

export type LeadStatus = 'new' | 'contacted' | 'viewing_scheduled' | 'negotiating' | 'closed_won' | 'closed_lost';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  full_name_ar?: string | null;
  phone?: string | null;
  role: UserRole;
  is_verified: boolean;
  email_verified: boolean;
  preferred_locale: Locale;
  avatar_url?: string | null;
  organization_id?: string | null;
  organization_name?: string | null;
  organization_type?: OrganizationType | null;
}

export interface LocationZone {
  id: string;
  governorate: string;
  governorate_ar: string;
  city: string;
  city_ar: string;
  area_name: string;
  area_name_ar: string;
  slug: string;
  latitude: number;
  longitude: number;
  description?: string | null;
  description_ar?: string | null;
  hero_image_url?: string | null;
  property_count?: number;
}

export interface PropertyMediaItem {
  id: string;
  url: string;
  media_type: 'image' | 'floor_plan' | 'video';
  caption?: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface PaymentPlan {
  down_payment_percent: number;
  installment_years: number;
  monthly_installment_egp?: number | null;
  delivery_date?: string | null;
  maintenance_deposit_percent?: number | null;
}

export interface DeveloperSummary {
  id: string;
  organization_id: string;
  name: string;
  name_ar: string;
  slug: string;
  description: string;
  description_ar: string;
  logo_url?: string | null;
  cover_image_url?: string | null;
  is_verified: boolean;
  founded_year?: number | null;
  active_projects_count?: number;
}

export interface AgentSummary {
  id: string;
  user_id: string;
  organization_id?: string | null;
  full_name: string;
  full_name_ar?: string | null;
  title: string;
  title_ar: string;
  bio: string;
  bio_ar: string;
  avatar_url?: string | null;
  phone?: string | null;
  languages: string[];
  specialization_areas: string[];
  is_verified: boolean;
  active_listings_count?: number;
}

export interface PropertySummary {
  id: string;
  slug: string;
  title: string;
  title_ar: string;
  purpose: PropertyPurpose;
  property_type: PropertyType;
  status: PropertyStatus;
  price_egp: number;
  area_sqm: number;
  bedrooms: number;
  bathrooms: number;
  finishing_status: FinishingStatus;
  payment_plan_type: PaymentPlanType;
  delivery_year?: number | null;
  city: string;
  city_ar: string;
  area_name: string;
  area_name_ar: string;
  compound_name?: string | null;
  compound_name_ar?: string | null;
  latitude: number;
  longitude: number;
  primary_image_url: string;
  is_featured: boolean;
  is_verified: boolean;
  is_favorited?: boolean;
  developer_name?: string | null;
  project_name?: string | null;
  created_at: string;
}

export interface PropertyDetail extends PropertySummary {
  description: string;
  description_ar: string;
  floor_number?: number | null;
  land_area_sqm?: number | null;
  is_furnished: boolean;
  payment_plan?: PaymentPlan | null;
  amenities: string[];
  nearby_landmarks: { name: string; name_ar: string; distance_minutes: number }[];
  media: PropertyMediaItem[];
  agent?: AgentSummary | null;
  developer?: DeveloperSummary | null;
  project_id?: string | null;
  organization_id: string;
  views_count: number;
}

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  name_ar: string;
  city: string;
  city_ar: string;
  area_name: string;
  area_name_ar: string;
  developer_id: string;
  developer_name: string;
  developer_name_ar: string;
  starting_price_egp: number;
  delivery_year: number;
  installment_years: number;
  down_payment_percent: number;
  hero_image_url: string;
  masterplan_summary: string;
  masterplan_summary_ar: string;
  total_units: number;
  available_units: number;
  is_featured: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AISearchRecommendation {
  property: PropertySummary;
  relevance_score: number;
  match_reasons: string[];
}

export interface AISearchResponse {
  query: string;
  extracted_filters: Record<string, unknown>;
  summary: string;
  recommendations: AISearchRecommendation[];
  model_used: string;
  latency_ms: number;
}

export interface ValuationResponse {
  estimated_min_egp: number;
  estimated_mid_egp: number;
  estimated_max_egp: number;
  price_per_sqm_egp: number;
  confidence_level: 'low' | 'moderate' | 'high';
  comparable_count: number;
  comparables: PropertySummary[];
  factors: string[];
  disclaimer: string;
  generated_at: string;
}
