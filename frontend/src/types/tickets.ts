export interface TicketCategory {
  id?: number;
  event_id?: number;
  name: string;
  description: string | null;
  quantity: number;
  registered_count: number;
  remaining_seats: number;
}

export interface TicketsConfig {
  event_id: number;
  max_capacity: number;
  total_registrations: number;
  remaining_event_seats: number;
  reg_start_at: string;
  reg_end_at: string;
  categories: TicketCategory[];
}

export interface TicketsConfigPayload {
  max_capacity: number;
  reg_start_at: string;
  reg_end_at: string;
  categories: {
    id?: number;
    name: string;
    description: string | null;
    quantity: number;
  }[];
}
