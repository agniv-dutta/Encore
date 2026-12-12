import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import type { EventRead } from "@/lib/api";
import { server } from "@/mocks/server";
import { WallPage } from "./WallPage";

function makeJwt(): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "1",
    role: "user",
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

function makeEvent(overrides: Partial<EventRead> = {}): EventRead {
  const event: EventRead = {
    id: 1,
    code: "JAZZ-01",
    name: "Midnight Brass Quartet",
    venue: "The Foundry",
    category: "concert",
    starts_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000).toISOString(),
    ticket_price: "1499.00",
    total_seats: 80,
    seats_available: 32,
    created_at: new Date().toISOString(),
    is_sold_out: false,
    has_started: false,
    ...overrides,
  };
  return {
    ...event,
    is_sold_out: overrides.is_sold_out ?? event.seats_available <= 0,
    has_started: overrides.has_started ?? new Date(event.starts_at).getTime() <= Date.now(),
  };
}

function renderWall() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/wall"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/wall"
              element={
                <ProtectedRoute>
                  <WallPage />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<p>Login route</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("WallPage", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt());
  });

  it("shows loading skeletons with aria-busy while fetching", async () => {
    server.use(
      http.get("*/api/events", async () => {
        await delay(150);
        return HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 });
      }),
    );

    renderWall();
    const region = screen.getByRole("region", { name: /the wall|events/i });
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent(/clerk is stacking fresh bills/i);

    await waitFor(() => {
      expect(region).toHaveAttribute("aria-busy", "false");
    });
  });

  it("renders poster details, soonest highlight, deterministic tilt, and polite result count", async () => {
    const baseNow = new Date();
    const soon = new Date(baseNow.getTime() + (3 * 24 + 4) * 60 * 60 * 1000 + 5 * 60 * 1000);
    const later = new Date(baseNow.getTime() + 10 * 24 * 60 * 60 * 1000);

    const events = [
      makeEvent({
        id: 11,
        name: "Midnight Brass Quartet",
        venue: "The Foundry",
        category: "concert",
        starts_at: soon.toISOString(),
        ticket_price: "1499.00",
        total_seats: 20,
        seats_available: 12,
      }),
      makeEvent({
        id: 22,
        code: "PLAY-02",
        name: "The Glass Menagerie",
        venue: "Royal Lyceum",
        category: "theatre",
        starts_at: later.toISOString(),
        ticket_price: "850.00",
        total_seats: 50,
        seats_available: 10,
      }),
    ];

    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: events, total: 12, page: 1, page_size: 10 }),
      ),
    );

    const firstRender = renderWall();
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Midnight Brass Quartet" })).toBeInTheDocument();
    });

    const articles = screen.getAllByRole("article");
    expect(articles).toHaveLength(2);
    expect(articles[0]).toHaveTextContent(/tonight's bill|next up/i);
    expect(articles[0]).toHaveTextContent("The Foundry");
    expect(articles[0]).toHaveTextContent("Concert");
    expect(articles[0]).toHaveTextContent("₹1,499.00");
    expect(articles[0]).toHaveTextContent(/doors in 3d 4h/i);
    expect(screen.getByRole("img", { name: "12 of 20 seats left" })).toBeInTheDocument();

    const liveStatus = screen.getByText("12 bills on the wall");
    expect(liveStatus).toHaveAttribute("aria-live", "polite");

    const tiltFirst = articles[0]!.getAttribute("data-tilt");
    expect(tiltFirst).toBeTruthy();

    firstRender.unmount();

    renderWall();
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Midnight Brass Quartet" })).toBeInTheDocument();
    });
    expect(screen.getAllByRole("article")[0]).toHaveAttribute("data-tilt", tiltFirst);
  });

  it("renders empty wall copy when no events are returned", async () => {
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [], total: 0, page: 1, page_size: 10 }),
      ),
    );

    renderWall();
    await waitFor(() => {
      expect(screen.getByText(/clerk hasn't pasted a bill yet/i)).toBeInTheDocument();
    });
  });

  it("shows a clerk-voice error with Retry button that refetches", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    server.use(
      http.get("*/api/events", () => {
        attempts += 1;
        if (attempts === 1) {
          return HttpResponse.json({ detail: "Database busy" }, { status: 503 });
        }
        return HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 });
      }),
    );

    renderWall();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Midnight Brass Quartet" })).toBeInTheDocument();
    });
    expect(attempts).toBe(2);
  });

  it("loads and appends next page with Paste up more, then hides it when exhausted", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
        if (page === 1) {
          return HttpResponse.json({
            items: [makeEvent({ id: 1, name: "Show One" })],
            total: 2,
            page: 1,
            page_size: 1,
          });
        }
        return HttpResponse.json({
          items: [makeEvent({ id: 2, code: "SHOW-2", name: "Show Two" })],
          total: 2,
          page: 2,
          page_size: 1,
        });
      }),
    );

    renderWall();
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Show One" })).toBeInTheDocument();
    });

    const loadMore = screen.getByRole("button", { name: /paste up more/i });
    await user.click(loadMore);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Show Two" })).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "Show One" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /paste up more/i })).not.toBeInTheDocument();
  });
});
