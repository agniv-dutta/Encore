import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const TOKEN_STORAGE_KEY = "encore.token";
export const SESSION_ENDED_NOTICE = "Session ended, show your ID again";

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
  sessionNotice: string | null;
  login: (token: string) => void;
  logout: () => void;
  expireSession: () => void;
  syncUser: (identity: { id: string; role: UserRole }) => void;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  sessionNotice: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  const padded = pad ? normalized + "=".repeat(4 - pad) : normalized;
  return atob(padded);
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) {
      return null;
    }
    const raw: unknown = JSON.parse(decodeBase64Url(parts[1]));
    if (typeof raw !== "object" || raw === null) {
      return null;
    }
    return raw as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function parseJwtUser(token: string): AuthUser | null {
  const record = decodeJwtPayload(token);
  if (!record) {
    return null;
  }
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
}

function readInitialAuth(): AuthState {
  if (typeof window === "undefined") {
    return { token: null, user: null, sessionNotice: null };
  }
  const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!stored) {
    return { token: null, user: null, sessionNotice: null };
  }
  const parsed = parseJwtUser(stored);
  if (!parsed) {
    const payload = decodeJwtPayload(stored);
    const expired = typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now();
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return {
      token: null,
      user: null,
      sessionNotice: expired ? SESSION_ENDED_NOTICE : null,
    };
  }
  return { token: stored, user: parsed, sessionNotice: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(readInitialAuth);

  const login = useCallback((nextToken: string) => {
    const parsed = parseJwtUser(nextToken);
    if (!parsed) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setAuth({ token: null, user: null, sessionNotice: null });
      return;
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setAuth({ token: nextToken, user: parsed, sessionNotice: null });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setAuth({ token: null, user: null, sessionNotice: null });
  }, []);

  const expireSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setAuth({ token: null, user: null, sessionNotice: SESSION_ENDED_NOTICE });
  }, []);

  const syncUser = useCallback((identity: { id: string; role: UserRole }) => {
    setAuth((prev) => {
      if (!prev.user) {
        return prev;
      }
      if (prev.user.id === identity.id && prev.user.role === identity.role) {
        return prev;
      }
      return { ...prev, user: { ...prev.user, ...identity } };
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token: auth.token,
      user: auth.user,
      isAuthenticated: auth.user !== null,
      isAdmin: auth.user?.role === "admin",
      sessionNotice: auth.sessionNotice,
      login,
      logout,
      expireSession,
      syncUser,
    }),
    [auth, login, logout, expireSession, syncUser],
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
