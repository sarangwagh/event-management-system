import type { EventSummary } from "@/types/events";
import type { SubmittedFieldEntry } from "@/types/public";
import type { TicketCategory } from "@/types/tickets";

export interface ParticipantRecord {
  id: number;
  registration_code: string;
  ticket_category_id: number;
  ticket_category_name: string;
  participant_name: string;
  participant_email: string;
  participant_phone: string | null;
  form_responses: Record<string, SubmittedFieldEntry>;
  created_at: string;
}

export interface EventManagementData {
  event: EventSummary;
  seats_remaining: number;
  ticket_breakdown: TicketCategory[];
  participants: ParticipantRecord[];
  total_matching: number;
}

export interface ParticipantFilters {
  search?: string;
  ticket_category_id?: string;
  date_from?: string;
  date_to?: string;
}
