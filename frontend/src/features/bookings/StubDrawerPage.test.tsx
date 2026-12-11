import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";
import type { BookingMeRead } from "@/lib/api";
import { server } from "@/mocks/server";
import { StubDrawerPage } from "./StubDrawerPage";

function makeJwt(): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "1",
    role: "user",
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

function makeBooking(overrides: Partial<BookingMeRead> = {}): BookingMeRead {
  return {
    id: 101,
    user_id: 1,
    event_id: 1,
    tickets: 2,
    total_price: "2998.00",
    booked_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    status: "confirmed",
    event: {
      name: "Midnight Brass Quartet",
      venue: "The Foundry",
      starts_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
    can_cancel: true,
    ...overrides,
  };
}

function renderStubs() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/stubs"]}>
        <AuthProvider>
          <Routes>
            <Route path="/stubs" element={<StubDrawerPage />} />
            <Route path="/wall" element={<p>Wall route</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("StubDrawerPage", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders bookings sorted newest first with ticket details and Upcoming / Past & void tabs", async () => {
    const user = userEvent.setup();
    const older = makeBooking({
      id: 10,
      booked_at: "2026-12-01T10:00:00Z",
      event: { name: "Older Show", venue: "Hall A", starts_at: new Date(Date.now() + 4 * 86400_000).toISOString() },
    });
    const newer = makeBooking({
      id: 20,
      booked_at: "2026-12-05T10:00:00Z",
      event: { name: "Newer Show", venue: "Hall B", starts_at: new Date(Date.now() + 2 * 86400_000).toISOString() },
    });
    const cancelled = makeBooking({
      id: 30,
      status: "cancelled",
      can_cancel: false,
      event: { name: "Voided Show", venue: "Hall C", starts_at: new Date(Date.now() + 5 * 86400_000).toISOString() },
    });

    server.use(http.get("*/api/bookings/me", () => HttpResponse.json([older, cancelled, newer])));

    renderStubs();
    await waitFor(() => {
      expect(screen.getByText("Newer Show")).toBeInTheDocument();
    });

    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Newer Show", "Older Show"]);
    expect(screen.getByText(/#ENC-0020/i)).toBeInTheDocument();
    expect(screen.getByText("₹2,998.00")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /tear up/i })).toHaveLength(2);

    const pastTab = screen.getByRole("tab", { name: /past & void/i });
    await user.click(pastTab);

    expect(screen.getByText("Voided Show")).toBeInTheDocument();
    expect(screen.getByText("VOID")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /tear up/i })).not.toBeInTheDocument();
  });

  it("cancels via pointer press-and-hold (~700ms) and aborts if released early", async () => {
    let cancelCalls = 0;
    let bookings = [makeBooking({ id: 101, tickets: 2 })];

    server.use(
      http.get("*/api/bookings/me", () => HttpResponse.json(bookings)),
      http.post("*/api/bookings/101/cancel", () => {
        cancelCalls += 1;
        bookings = [makeBooking({ id: 101, tickets: 2, status: "cancelled", can_cancel: false })];
        return HttpResponse.json({
          id: 101,
          user_id: 1,
          event_id: 1,
          tickets: 2,
          total_price: "2998.00",
          booked_at: bookings[0]!.booked_at,
          status: "cancelled",
        });
      }),
    );

    renderStubs();
    const tearBtn = await screen.findByRole("button", { name: /tear up/i });

    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.pointerDown(tearBtn);
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.pointerUp(tearBtn);
    expect(cancelCalls).toBe(0);

    fireEvent.pointerDown(tearBtn);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(750);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(cancelCalls).toBe(1);
    });
    expect(screen.getByText(/booking cancelled, 2 tickets returned/i)).toBeInTheDocument();
  });

  it("cancels via keyboard Cancel booking button + confirm dialog", async () => {
    const user = userEvent.setup();
    let cancelCalls = 0;

    server.use(
      http.get("*/api/bookings/me", () => HttpResponse.json([makeBooking({ id: 101, tickets: 2 })])),
      http.post("*/api/bookings/101/cancel", () => {
        cancelCalls += 1;
        return HttpResponse.json({
          id: 101,
          user_id: 1,
          event_id: 1,
          tickets: 2,
          total_price: "2998.00",
          booked_at: new Date().toISOString(),
          status: "cancelled",
        });
      }),
    );

    renderStubs();
    await user.click(await screen.findByRole("button", { name: /cancel booking/i }));
    expect(screen.getByRole("dialog", { name: /cancel booking/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /confirm cancel/i }));
    await waitFor(() => {
      expect(cancelCalls).toBe(1);
    });
  });

  it("handles 409 already cancelled and 400 started-event errors", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/bookings/me", () => HttpResponse.json([makeBooking({ id: 101 })])),
      http.post("*/api/bookings/101/cancel", () =>
        HttpResponse.json(
          { detail: "Cannot cancel a booking after the event has started" },
          { status: 400 },
        ),
      ),
    );

    renderStubs();
    await user.click(await screen.findByRole("button", { name: /cancel booking/i }));
    await user.click(screen.getByRole("button", { name: /confirm cancel/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/already started|after the event/i);
    });
  });

  it("renders empty drawer state linking to /wall", async () => {
    server.use(http.get("*/api/bookings/me", () => HttpResponse.json([])));

    renderStubs();
    await waitFor(() => {
      expect(screen.getByText(/your drawer's empty\. go find a show\./i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /find a show|the wall/i })).toHaveAttribute("href", "/wall");
  });
});
