export type EventMode = "online" | "offline";
export type EventStatus = "draft" | "published" | "cancelled";

export interface EventSummary {
  id: number;
  organization_id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  event_date: string;
  start_time: string;
  end_time: string;
  venue: string;
  mode: EventMode;
  organizer_details: string;
  contact_info: string;
  banner_url: string | null;
  logo_url: string | null;
  gallery_urls: string[];
  promo_video_url: string | null;
  status: EventStatus;
  registrations_open: boolean;
  max_capacity: number;
  reg_start_at: string;
  reg_end_at: string;
  total_registrations: number;
  created_at: string;
  updated_at: string;
}

export interface EventPayload {
  name: string;
  description: string;
  category: string;
  event_date: string;
  start_time: string;
  end_time: string;
  venue: string;
  mode: EventMode;
  organizer_details: string;
  contact_info: string;
  banner_url: string | null;
  logo_url: string | null;
  gallery_urls?: string[];
  promo_video_url?: string | null;
  max_capacity?: number;
  reg_start_at?: string;
  reg_end_at?: string;
}

export interface RecentRegistration {
  id: number;
  registration_code: string;
  event_id: number;
  event_name: string;
  ticket_category_name: string;
  participant_name: string;
  participant_email: string;
  created_at: string;
}

export interface RegistrationTrendPoint {
  date: string;
  count: number;
}

export interface DashboardStats {
  total_events: number;
  active_events: number;
  total_registrations: number;
  upcoming_events: EventSummary[];
  past_events: EventSummary[];
  recent_registrations: RecentRegistration[];
  registration_trend: RegistrationTrendPoint[];
}
