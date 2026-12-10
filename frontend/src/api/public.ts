import { apiRequest } from "@/api/client";
import type { FormValuesMap } from "@/lib/formValidation";
import type { PublicEventDetail, RegistrationConfirmation } from "@/types/public";

export function fetchPublicEvent(slug: string): Promise<PublicEventDetail> {
  return apiRequest<PublicEventDetail>(`/api/public/events/${encodeURIComponent(slug)}`);
}

export function submitPublicRegistration(
  slug: string,
  payload: { ticket_category_id: number; responses: FormValuesMap }
): Promise<RegistrationConfirmation> {
  return apiRequest<RegistrationConfirmation>(
    `/api/public/events/${encodeURIComponent(slug)}/register`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function fetchRegistrationConfirmation(
  slug: string,
  registrationCode: string
): Promise<RegistrationConfirmation> {
  return apiRequest<RegistrationConfirmation>(
    `/api/public/events/${encodeURIComponent(slug)}/registrations/${encodeURIComponent(
      registrationCode
    )}`
  );
}
