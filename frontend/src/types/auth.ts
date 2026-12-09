export interface Organization {
  id: number;
  name: string;
  email: string;
  phone: string;
  logo_url: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  organization: Organization;
}

export interface LoginPayload {
  email: string;
  password: string;
}
