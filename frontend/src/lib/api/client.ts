import { TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";

export interface FastApiValidationDetail {
  loc: Array<string | number>;
  msg: string;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export type QueryValue = string | number | boolean | Date | null | undefined;

export function buildQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (value instanceof Date) {
      search.set(key, value.toISOString());
    } else {
      search.set(key, String(value));
    }
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let handledUnauthorizedToken: string | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
  handledUnauthorizedToken = null;
}

function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";
}

function getStoredToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

function normalizeFieldErrors(detail: unknown): Record<string, string> | undefined {
  if (!Array.isArray(detail)) {
    return undefined;
  }
  const errors: Record<string, string> = {};
  for (const entry of detail) {
    if (typeof entry === "object" && entry !== null && "loc" in entry && "msg" in entry) {
      const { loc, msg } = entry as FastApiValidationDetail;
      const field = loc[loc.length - 1];
      if (typeof field === "string" && typeof msg === "string" && !errors[field]) {
        errors[field] = msg;
      }
    }
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, headers = {}, signal } = options;
  const token = getStoredToken();

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...headers,
  };
  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch {
    throw new ApiError(0, "Box office unreachable. Check your connection and try again.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      token !== null &&
      !path.startsWith("/api/auth/login") &&
      unauthorizedHandler &&
      handledUnauthorizedToken !== token
    ) {
      handledUnauthorizedToken = token;
      unauthorizedHandler();
    }

    const detail =
      typeof data === "object" && data !== null && "detail" in data ? data.detail : undefined;
    const fieldErrors = normalizeFieldErrors(detail);
    const message =
      typeof detail === "string"
        ? detail
        : fieldErrors
          ? (Object.values(fieldErrors)[0] ?? "Validation failed")
          : "Something went wrong at the box office.";

    throw new ApiError(response.status, message, fieldErrors);
  }

  return data as T;
}
