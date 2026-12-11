function resolveApiBaseUrl(raw?: string): string {
  const trimmed = raw?.trim().replace(/\/$/, "");
  if (!trimmed) return "http://localhost:8000";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

const TOKEN_STORAGE_KEY = "ems_access_token";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function resolveMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, body, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
    body,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let detail: unknown = null;
    try {
      const errorData = (await response.json()) as { detail?: unknown };
      detail = errorData.detail;
      if (typeof errorData.detail === "string") {
        message = errorData.detail;
      } else if (
        errorData.detail &&
        typeof errorData.detail === "object" &&
        "message" in errorData.detail &&
        typeof (errorData.detail as { message?: unknown }).message === "string"
      ) {
        message = (errorData.detail as { message: string }).message;
      } else if (Array.isArray(errorData.detail) && errorData.detail.length > 0) {
        const first = errorData.detail[0] as { msg?: string };
        if (first?.msg) {
          message = first.msg;
        }
      }
    } catch {
      // Fall back to HTTP status text when error body is not JSON.
    }
    if (auth && response.status === 401) {
      setStoredToken(null);
      window.dispatchEvent(new Event("ems:unauthorized"));
    }
    throw new ApiError(message, response.status, detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function checkApiHealth(): Promise<{ status: string; database: string }> {
  return apiRequest<{ status: string; database: string }>("/api/health");
}

export { API_BASE_URL };
