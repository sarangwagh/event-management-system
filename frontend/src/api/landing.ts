import { apiRequest } from "@/api/client";
import type { LandingPageConfig } from "@/types/landing";

export function fetchLandingPage(eventId: number | string): Promise<LandingPageConfig> {
  return apiRequest<LandingPageConfig>(`/api/events/${eventId}/landing-page`, {
    auth: true,
  });
}

export function updateLandingPage(
  eventId: number | string,
  payload: Omit<LandingPageConfig, "id" | "event_id" | "updated_at">
): Promise<LandingPageConfig> {
  return apiRequest<LandingPageConfig>(`/api/events/${eventId}/landing-page`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify(payload),
  });
}
