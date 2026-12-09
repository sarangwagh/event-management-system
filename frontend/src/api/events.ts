import { apiRequest } from "@/api/client";
import type { DashboardStats, EventPayload, EventStatus, EventSummary } from "@/types/events";

export function fetchDashboard(): Promise<DashboardStats> {
  return apiRequest<DashboardStats>("/api/dashboard", { auth: true });
}

export function fetchEvents(): Promise<EventSummary[]> {
  return apiRequest<EventSummary[]>("/api/events", { auth: true });
}

export function fetchEvent(eventId: number | string): Promise<EventSummary> {
  return apiRequest<EventSummary>(`/api/events/${eventId}`, { auth: true });
}

export function createEvent(payload: EventPayload): Promise<EventSummary> {
  return apiRequest<EventSummary>("/api/events", {
    method: "POST",
    auth: true,
    body: JSON.stringify(payload),
  });
}

export function updateEvent(eventId: number | string, payload: EventPayload): Promise<EventSummary> {
  return apiRequest<EventSummary>(`/api/events/${eventId}`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify(payload),
  });
}

export function updateEventStatus(
  eventId: number | string,
  payload: { status?: EventStatus; registrations_open?: boolean }
): Promise<EventSummary> {
  return apiRequest<EventSummary>(`/api/events/${eventId}/status`, {
    method: "PATCH",
    auth: true,
    body: JSON.stringify(payload),
  });
}

export function deleteEvent(eventId: number | string): Promise<void> {
  return apiRequest<void>(`/api/events/${eventId}`, {
    method: "DELETE",
    auth: true,
  });
}

export function uploadImage(
  file: File,
  folder: "events" | "landing" | "organizations" = "events"
): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<{ url: string }>(`/api/uploads/image?folder=${folder}`, {
    method: "POST",
    auth: true,
    body: formData,
  });
}
