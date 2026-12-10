import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  fetchCurrentOrganization,
  loginOrganization,
  logoutOrganization,
  signupOrganization,
} from "@/api/auth";
import { getStoredToken, setStoredToken } from "@/api/client";
import type { LoginPayload, Organization } from "@/types/auth";

interface AuthContextValue {
  organization: Organization | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  signup: (formData: FormData) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    fetchCurrentOrganization()
      .then((org) => setOrganization(org))
      .catch(() => {
        setStoredToken(null);
        setOrganization(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setStoredToken(null);
      setOrganization(null);
    };
    window.addEventListener("ems:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("ems:unauthorized", handleUnauthorized);
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await loginOrganization(payload);
    setStoredToken(res.access_token);
    setOrganization(res.organization);
  }, []);

  const signup = useCallback(async (formData: FormData) => {
    const res = await signupOrganization(formData);
    setStoredToken(res.access_token);
    setOrganization(res.organization);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutOrganization();
    } catch {
      // Clear local session even if backend logout call fails.
    } finally {
      setStoredToken(null);
      setOrganization(null);
    }
  }, []);

  const value = useMemo(
    () => ({ organization, isLoading, login, signup, logout }),
    [organization, isLoading, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
