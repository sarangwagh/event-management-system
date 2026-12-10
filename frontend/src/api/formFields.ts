import { apiRequest } from "@/api/client";
import type { FormFieldConfig } from "@/types/formFields";

export function fetchFormFields(eventId: number | string): Promise<FormFieldConfig[]> {
  return apiRequest<FormFieldConfig[]>(`/api/events/${eventId}/form-fields`, {
    auth: true,
  });
}

export function saveFormFields(
  eventId: number | string,
  fields: FormFieldConfig[]
): Promise<FormFieldConfig[]> {
  return apiRequest<FormFieldConfig[]>(`/api/events/${eventId}/form-fields`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify({ fields }),
  });
}
