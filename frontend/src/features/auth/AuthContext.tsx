import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const TOKEN_STORAGE_KEY = "encore.token";

export type UserRole = "user" | "admin";

export interface AuthUser {
  id: string;
  role: UserRole;
  exp: number;
}

export interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  const padded = pad ? normalized + "=".repeat(4 - pad) : normalized;
  return atob(padded);
}

export function parseJwtUser(token: string): AuthUser | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) {
      return null;
    }
    const raw: unknown = JSON.parse(decodeBase64Url(parts[1]));
    if (typeof raw !== "object" || raw === null) {
      return null;
    }
    const record = raw as Record<string, unknown>;
    const sub = record.sub;
    const role = record.role;
    const exp = record.exp;

    const id = typeof sub === "string" || typeof sub === "number" ? String(sub) : "";
    if (!id) {
      return null;
    }
    if (role !== "user" && role !== "admin") {
      return null;
    }
    if (typeof exp !== "number" || !Number.isFinite(exp)) {
      return null;
    }
    if (exp * 1000 <= Date.now()) {
      return null;
    }

    return { id, role, exp };
  } catch {
    return null;
  }
}

function readInitialAuth(): { token: string | null; user: AuthUser | null } {
  if (typeof window === "undefined") {
    return { token: null, user: null };
  }
  const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!stored) {
    return { token: null, user: null };
  }
  const parsed = parseJwtUser(stored);
  if (!parsed) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return { token: null, user: null };
  }
  return { token: stored, user: parsed };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<{ token: string | null; user: AuthUser | null }>(
    readInitialAuth,
  );

  const login = useCallback((nextToken: string) => {
    const parsed = parseJwtUser(nextToken);
    if (!parsed) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setAuth({ token: null, user: null });
      return;
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setAuth({ token: nextToken, user: parsed });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setAuth({ token: null, user: null });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token: auth.token,
      user: auth.user,
      isAuthenticated: auth.user !== null,
      isAdmin: auth.user?.role === "admin",
      login,
      logout,
    }),
    [auth, login, logout],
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
