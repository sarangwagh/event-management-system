import type { EventSummary } from "@/types/events";
import type { FormFieldConfig } from "@/types/formFields";
import type { LandingPageConfig } from "@/types/landing";
import type { TicketCategory } from "@/types/tickets";

export interface PublicAvailability {
  is_open: boolean;
  status_code: string;
  message: string;
}

export interface PublicEventDetail {
  event: EventSummary;
  organization_name: string;
  organization_logo_url: string | null;
  landing_page: LandingPageConfig;
  form_fields: FormFieldConfig[];
  ticket_categories: TicketCategory[];
  event_remaining_seats: number;
  availability: PublicAvailability;
}

export interface SubmittedFieldEntry {
  label: string;
  field_type: string;
  value: string | string[];
  file_name?: string | null;
}

export interface RegistrationConfirmation {
  registration_code: string;
  event_name: string;
  event_slug: string;
  organization_name?: string | null;
  primary_color?: string | null;
  accent_color?: string | null;
  event_date: string;
  start_time: string;
  end_time: string;
  venue: string;
  mode: string;
  ticket_category_name: string;
  participant_name: string;
  participant_email: string;
  form_responses: Record<string, SubmittedFieldEntry>;
  created_at: string;
}
