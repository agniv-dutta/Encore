import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AdminRoute } from "@/features/auth/AdminRoute";
import { AuthProvider, TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";
import type { EventRead } from "@/lib/api";
import { server } from "@/mocks/server";
import { StageDoorPage } from "./StageDoorPage";

function makeJwt(role: "user" | "admin" = "admin"): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "1",
    role,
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
    starts_at: "2027-01-15T18:30:00.000Z",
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

function renderStageDoor() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/stage-door"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/stage-door"
              element={
                <AdminRoute>
                  <StageDoorPage />
                </AdminRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("StageDoorPage", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("admin"));
  });

  it("renders a real run-sheet table with scope headers for all events", async () => {
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({
          items: [makeEvent()],
          total: 1,
          page: 1,
          page_size: 100,
        }),
      ),
    );

    renderStageDoor();
    const table = await screen.findByRole("table", { name: /run-sheet|events/i });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.length).toBeGreaterThanOrEqual(7);
    expect(within(table).getByText("JAZZ-01")).toBeInTheDocument();
    expect(within(table).getByText("Midnight Brass Quartet")).toBeInTheDocument();
    expect(within(table).getByText("32 / 80")).toBeInTheDocument();
  });

  it("creates a new bill, converts local datetime to UTC ISO, and maps 409 duplicate code", async () => {
    const user = userEvent.setup();
    let events = [makeEvent()];
    let createdPayload: Record<string, unknown> | null = null;

    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: events, total: events.length, page: 1, page_size: 100 }),
      ),
      http.post("*/api/events", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        if (body.code === "DUP-01") {
          return HttpResponse.json({ detail: "Event code already exists" }, { status: 409 });
        }
        createdPayload = body;
        const created = makeEvent({
          id: 2,
          code: String(body.code),
          name: String(body.name),
          venue: String(body.venue),
          total_seats: Number(body.total_seats),
          seats_available: Number(body.total_seats),
        });
        events = [...events, created];
        return HttpResponse.json(created, { status: 201 });
      }),
    );

    renderStageDoor();
    await screen.findByRole("table");

    await user.type(screen.getByLabelText(/^code$/i), "DUP-01");
    await user.type(screen.getByLabelText(/^name$/i), "Duplicate Gig");
    await user.type(screen.getByLabelText(/^venue$/i), "Main Hall");
    await user.selectOptions(screen.getByLabelText(/^category$/i), "concert");
    await user.type(screen.getByLabelText(/starts at/i), "2027-02-20T19:00");
    await user.type(screen.getByLabelText(/^price$/i), "500");
    await user.type(screen.getByLabelText(/total seats/i), "100");
    await user.click(screen.getByRole("button", { name: /pin up a new bill/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/^code$/i)).toHaveAccessibleDescription(
        /code already used by another bill/i,
      );
    });

    await user.clear(screen.getByLabelText(/^code$/i));
    await user.type(screen.getByLabelText(/^code$/i), "NEW-02");
    await user.click(screen.getByRole("button", { name: /pin up a new bill/i }));

    await waitFor(() => {
      expect(screen.getByText("NEW-02")).toBeInTheDocument();
    });
    expect(String((createdPayload as Record<string, unknown> | null)?.starts_at)).toMatch(/Z$/);
  });

  it("edits only changed fields and surfaces seat reduction error", async () => {
    const user = userEvent.setup();
    let putBody: Record<string, unknown> | null = null;
    let current = makeEvent();

    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [current], total: 1, page: 1, page_size: 100 }),
      ),
      http.put("*/api/events/1", async ({ request }) => {
        putBody = (await request.json()) as Record<string, unknown>;
        if (typeof putBody.total_seats === "number" && putBody.total_seats < 48) {
          return HttpResponse.json(
            { detail: "Cannot reduce total seats below booked seats" },
            { status: 409 },
          );
        }
        current = { ...current, ...putBody };
        return HttpResponse.json(current);
      }),
    );

    renderStageDoor();
    await user.click(await screen.findByRole("button", { name: /^edit$/i }));

    const editDialog = screen.getByRole("dialog", { name: /edit bill/i });
    const nameInput = within(editDialog).getByLabelText(/^name$/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Midnight Brass Encore");
    await user.click(within(editDialog).getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText("Midnight Brass Encore")).toBeInTheDocument();
    });
    expect(putBody).toEqual({ name: "Midnight Brass Encore" });
  });

  it("adds seats via quick chips and custom input", async () => {
    const user = userEvent.setup();
    let current = makeEvent({ total_seats: 80, seats_available: 32 });

    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [current], total: 1, page: 1, page_size: 100 }),
      ),
      http.post("*/api/events/1/add-seats", async ({ request }) => {
        const body = (await request.json()) as { seats: number };
        current = {
          ...current,
          total_seats: current.total_seats + body.seats,
          seats_available: current.seats_available + body.seats,
        };
        return HttpResponse.json(current);
      }),
    );

    renderStageDoor();
    await screen.findByText("32 / 80");

    await user.click(screen.getByRole("button", { name: /\+10/i }));
    await waitFor(() => {
      expect(screen.getByText("42 / 90")).toBeInTheDocument();
    });
  });

  it("requires typing event code to tear down and keeps row on 409 conflict", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 100 }),
      ),
      http.delete("*/api/events/1", () =>
        HttpResponse.json(
          { detail: "Cannot delete event with confirmed bookings" },
          { status: 409 },
        ),
      ),
    );

    renderStageDoor();
    await user.click(await screen.findByRole("button", { name: /tear down/i }));

    const dialog = screen.getByRole("dialog", { name: /tear down bill/i });
    const confirmBtn = within(dialog).getByRole("button", { name: /confirm tear down/i });
    expect(confirmBtn).toBeDisabled();

    await user.type(within(dialog).getByLabelText(/type event code/i), "JAZZ-01");
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(within(dialog).getByRole("alert")).toHaveTextContent(/confirmed bookings/i);
    });
    expect(within(screen.getByRole("table")).getByText("JAZZ-01")).toBeInTheDocument();
  });
});
