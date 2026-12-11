export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface FastApiValidationItem {
  loc: Array<string | number>;
  msg: string;
}

export class AuthRequestError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

function extractFieldErrors(detail: unknown): Record<string, string> | undefined {
  if (!Array.isArray(detail)) {
    return undefined;
  }
  const errors: Record<string, string> = {};
  for (const item of detail) {
    if (typeof item === "object" && item !== null && "loc" in item && "msg" in item) {
      const { loc, msg } = item as FastApiValidationItem;
      const last = loc[loc.length - 1];
      if (typeof last === "string" && typeof msg === "string" && !errors[last]) {
        errors[last] = msg;
      }
    }
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError(0, "Box office unreachable. Check your connection and try again.");
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      typeof data === "object" && data !== null && "detail" in data ? data.detail : undefined;
    const fieldErrors = extractFieldErrors(detail);
    const message =
      typeof detail === "string" ? detail : "Something went wrong at the box office.";
    throw new AuthRequestError(response.status, message, fieldErrors);
  }

  return data as T;
}

export async function registerUser(payload: RegisterPayload): Promise<void> {
  await postJson("/api/auth/register", payload);
}

export async function loginUser(payload: LoginPayload): Promise<TokenResponse> {
  return postJson<TokenResponse>("/api/auth/login", payload);
}
