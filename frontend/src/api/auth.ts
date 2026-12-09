import { apiRequest } from "@/api/client";
import type { AuthResponse, LoginPayload, Organization } from "@/types/auth";

export function signupOrganization(formData: FormData): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/signup", {
    method: "POST",
    body: formData,
  });
}

export function loginOrganization(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentOrganization(): Promise<Organization> {
  return apiRequest<Organization>("/api/auth/me", {
    method: "GET",
    auth: true,
  });
}

export function logoutOrganization(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/api/auth/logout", {
    method: "POST",
    auth: true,
  });
}
