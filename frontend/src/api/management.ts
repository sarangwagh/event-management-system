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

export async function openProtectedRegistrationFile(
  eventId: number | string,
  fileRef: string,
  downloadName?: string
): Promise<void> {
  const token = getStoredToken();
  const response = await fetch(
    `${API_BASE_URL}/api/events/${eventId}/files/${encodeURIComponent(fileRef)}`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }
  );
  if (!response.ok) {
    let message = "Unable to download attachment.";
    try {
      const errBody = (await response.json()) as { detail?: unknown };
      if (typeof errBody.detail === "string" && errBody.detail.trim()) {
        message = errBody.detail;
      }
    } catch {
      // Ignore non-JSON error responses.
    }
    throw new ApiError(message, response.status);
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = downloadName || fileRef;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
