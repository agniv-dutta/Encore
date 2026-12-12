/**
 * Integration-level auth lifecycle under MSW.
 *
 * E2E-only items (cannot be proven here with a mocked network):
 * - a real server-issued JWT expiring while the tab stays open;
 * - CORS/preflight from the actual Vite origin;
 * - a real 403 from an admin endpoint reached with a user token.
 */
import { QueryClient } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/AppRoutes";
import { server } from "@/mocks/server";
import { SESSION_ENDED_NOTICE, TOKEN_STORAGE_KEY } from "./AuthContext";

function makeJwt(role: "user" | "admin", expiresInSeconds = 3600): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "1",
    role,
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
  })}.sig`;
}

function makeUser(role: "user" | "admin") {
  return {
    id: 1,
    email: "reader@example.com",
    full_name: "Reader",
    role,
    created_at: new Date().toISOString(),
  };
}

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe("session lifecycle", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("takes the role from /api/auth/me instead of the token claim", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("admin"));
    server.use(
      http.get("*/api/auth/me", () => HttpResponse.json(makeUser("user"))),
    );

    renderApp("/stage-door");

    expect(await screen.findByText(/stage door is staff only/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Stage Door" })).not.toBeInTheDocument();
    });
  });

  it("logs out, clears the query cache and shows the notice on a mid-session 401", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("user"));
    server.use(
      http.get("*/api/auth/me", () => HttpResponse.json(makeUser("user"))),
      http.get("*/api/bookings/me", () =>
        HttpResponse.json({ detail: "Not authenticated" }, { status: 401 }),
      ),
    );
    const clearSpy = vi.spyOn(QueryClient.prototype, "clear");

    renderApp("/stubs");

    expect(await screen.findByText(SESSION_ENDED_NOTICE)).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });

  it("shows the notice when a stored token has already expired", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("user", -60));

    renderApp("/wall");

    expect(await screen.findByText(SESSION_ENDED_NOTICE)).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
