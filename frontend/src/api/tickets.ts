import { apiRequest } from "@/api/client";
import type { TicketsConfig, TicketsConfigPayload } from "@/types/tickets";

export function fetchTicketsConfig(eventId: number | string): Promise<TicketsConfig> {
  return apiRequest<TicketsConfig>(`/api/events/${eventId}/tickets`, {
    auth: true,
  });
}

export function saveTicketsConfig(
  eventId: number | string,
  payload: TicketsConfigPayload
): Promise<TicketsConfig> {
  return apiRequest<TicketsConfig>(`/api/events/${eventId}/tickets`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify(payload),
  });
}
