import { request } from "./client";
import type { LoginRequest, RegisterRequest, TokenResponse, UserRead } from "./types";

export const authApi = {
  register(payload: RegisterRequest): Promise<UserRead> {
    return request<UserRead>("/api/auth/register", { method: "POST", body: payload });
  },
  login(payload: LoginRequest): Promise<TokenResponse> {
    return request<TokenResponse>("/api/auth/login", { method: "POST", body: payload });
  },
  me(): Promise<UserRead> {
    return request<UserRead>("/api/auth/me");
  },
};
