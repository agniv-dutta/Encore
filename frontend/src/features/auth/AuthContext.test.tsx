import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY, useAuth } from "./AuthContext";

function makeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

function AuthHarness() {
  const { user, isAuthenticated, login, logout } = useAuth();
  const validToken = makeJwt({
    sub: "42",
    role: "admin",
    exp: Math.floor(Date.now() / 1000) + 3600,
  });

  return (
    <div>
      <p data-testid="status">{isAuthenticated ? `in:${user?.id}:${user?.role}` : "out"}</p>
      <button type="button" onClick={() => login(validToken)}>
        Sign in
      </button>
      <button type="button" onClick={logout}>
        Sign out
      </button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("logs in, persists token to localStorage, exposes decoded user, and logs out", async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId("status")).toHaveTextContent("out");

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByTestId("status")).toHaveTextContent("in:42:admin");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByTestId("status")).toHaveTextContent("out");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it("treats an expired token on load as logged out and clears it", () => {
    const expired = makeJwt({
      sub: "7",
      role: "user",
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    localStorage.setItem(TOKEN_STORAGE_KEY, expired);

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId("status")).toHaveTextContent("out");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it("ignores malformed tokens safely", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "not-a-valid-jwt");

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId("status")).toHaveTextContent("out");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
