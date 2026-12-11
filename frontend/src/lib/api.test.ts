import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";
import { server } from "@/mocks/server";
import {
  ApiError,
  buildQueryString,
  registerUnauthorizedHandler,
  request,
} from "./api";

describe("api client", () => {
  beforeEach(() => {
    localStorage.clear();
    registerUnauthorizedHandler(null);
  });

  it("prefixes VITE_API_URL, sends JSON, and attaches Bearer token when present", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "tok-123");
    let seenUrl = "";
    let seenAuth: string | null = null;
    let seenContentType: string | null = null;
    let seenBody: unknown = null;

    server.use(
      http.post("http://localhost:8000/api/events/1/book", async ({ request: req }) => {
        seenUrl = req.url;
        seenAuth = req.headers.get("Authorization");
        seenContentType = req.headers.get("Content-Type");
        seenBody = await req.json();
        return HttpResponse.json({ id: 7, tickets: 2 }, { status: 201 });
      }),
    );

    const res = await request<{ id: number; tickets: number }>("/api/events/1/book", {
      method: "POST",
      body: { tickets: 2 },
    });

    expect(res).toEqual({ id: 7, tickets: 2 });
    expect(seenUrl).toBe("http://localhost:8000/api/events/1/book");
    expect(seenAuth).toBe("Bearer tok-123");
    expect(seenContentType).toContain("application/json");
    expect(seenBody).toEqual({ tickets: 2 });
  });

  it("throws ApiError with message from detail string and normalises 422 fieldErrors", async () => {
    server.use(
      http.get("http://localhost:8000/api/events", () =>
        HttpResponse.json({ detail: "Not enough seats available" }, { status: 409 }),
      ),
    );

    await expect(request("/api/events")).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: "Not enough seats available",
    });

    server.use(
      http.post("http://localhost:8000/api/events", () =>
        HttpResponse.json(
          {
            detail: [
              { loc: ["body", "code"], msg: "String should have at least 1 character" },
              { loc: ["body", "total_seats"], msg: "Input should be greater than or equal to 1" },
            ],
          },
          { status: 422 },
        ),
      ),
    );

    try {
      await request("/api/events", { method: "POST", body: {} });
      expect.unreachable("Should have thrown ApiError");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(422);
      expect(apiErr.fieldErrors).toEqual({
        code: "String should have at least 1 character",
        total_seats: "Input should be greater than or equal to 1",
      });
    }
  });

  it("triggers onUnauthorized exactly once on 401 for authenticated requests, but never for login", async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);
    localStorage.setItem(TOKEN_STORAGE_KEY, "expired-tok");

    server.use(
      http.get("http://localhost:8000/api/bookings/me", () =>
        HttpResponse.json({ detail: "Invalid token" }, { status: 401 }),
      ),
      http.post("http://localhost:8000/api/auth/login", () =>
        HttpResponse.json({ detail: "Invalid email or password" }, { status: 401 }),
      ),
    );

    await expect(request("/api/auth/login", { method: "POST", body: {} })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(onUnauthorized).not.toHaveBeenCalled();

    await Promise.allSettled([request("/api/bookings/me"), request("/api/bookings/me")]);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("converts network errors into ApiError with status 0 and a friendly message", async () => {
    server.use(http.get("http://localhost:8000/api/events", () => HttpResponse.error()));

    try {
      await request("/api/events");
      expect.unreachable("Should have thrown ApiError");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(0);
      expect(apiErr.message).toMatch(/unreachable|connection|try again/i);
    }
  });

  it("builds query strings dropping empty/undefined values and encoding dates as ISO UTC", () => {
    const date = new Date("2026-12-20T18:30:00+05:30");
    const qs = buildQueryString({
      q: "jazz",
      venue: "",
      category: undefined,
      min_price: 0,
      date_from: date,
    });

    expect(qs).toBe(`?q=jazz&min_price=0&date_from=${encodeURIComponent("2026-12-20T13:00:00.000Z")}`);
    expect(buildQueryString({ q: "", venue: undefined })).toBe("");
  });
});
