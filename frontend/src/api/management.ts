import { API_BASE_URL, ApiError, apiRequest, getStoredToken } from "@/api/client";
import type { EventManagementData, ParticipantFilters } from "@/types/management";

function buildFilterQuery(filters: ParticipantFilters): string {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.ticket_category_id) params.set("ticket_category_id", filters.ticket_category_id);
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function fetchEventManagement(
  eventId: number | string,
  filters: ParticipantFilters = {}
): Promise<EventManagementData> {
  return apiRequest<EventManagementData>(
    `/api/events/${eventId}/manage${buildFilterQuery(filters)}`,
    { auth: true }
  );
}

export async function downloadParticipantsCsv(
  eventId: number | string,
  slug: string,
  filters: ParticipantFilters = {}
): Promise<void> {
  const token = getStoredToken();
  const response = await fetch(
    `${API_BASE_URL}/api/events/${eventId}/participants/export${buildFilterQuery(filters)}`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }
  );
  if (!response.ok) {
    throw new ApiError("Failed to export CSV.", response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slug}-participants.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
