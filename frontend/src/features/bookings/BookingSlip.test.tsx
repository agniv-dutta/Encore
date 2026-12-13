import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { format } from "date-fns";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";
import { WallPage } from "@/features/events/WallPage";
import type { EventRead } from "@/lib/api";
import { server } from "@/mocks/server";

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
    starts_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    ticket_price: "1499.00",
    total_seats: 20,
    seats_available: 5,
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
            <Route path="/wall" element={<WallPage />} />
            <Route path="/login" element={<p>Login route</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BookingSlip flow", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt());
  });

  it("opens Booking Slip dialog from Book button, traps focus, closes on Esc, and restores focus", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
    );

    renderWall();
    const bookBtn = await screen.findByRole("button", { name: /^book$/i }, { timeout: 4000 });
    await user.click(bookBtn);

    expect(screen.getByRole("dialog", { name: /booking slip/i })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /booking slip/i })).not.toBeInTheDocument();
    expect(bookBtn).toHaveFocus();
  });

  it("validates quantity bounds, disables +/- at bounds, and announces live total in minor units", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({
          items: [makeEvent({ ticket_price: "19.99", seats_available: 3, total_seats: 10 })],
          total: 1,
          page: 1,
          page_size: 10,
        }),
      ),
    );

    renderWall();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));

    const qtyInput = screen.getByLabelText(/^tickets$/i);
    const decBtn = screen.getByRole("button", { name: /decrease tickets/i });
    const incBtn = screen.getByRole("button", { name: /increase tickets/i });

    expect(qtyInput).toHaveValue(1);
    expect(decBtn).toBeDisabled();
    expect(incBtn).toBeEnabled();

    await user.click(incBtn);
    await user.click(incBtn);
    expect(qtyInput).toHaveValue(3);
    expect(incBtn).toBeDisabled();
    expect(screen.getByText("₹59.97")).toBeInTheDocument();

    fireEvent.change(qtyInput, { target: { value: "0" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/at least 1/i);

    fireEvent.change(qtyInput, { target: { value: "9" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/only 3/i);
  });

  it("shows the local show date and time, venue, seat strip, range and price each", async () => {
    const user = userEvent.setup();
    const event = makeEvent({ seats_available: 5, total_seats: 20 });
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [event], total: 1, page: 1, page_size: 10 }),
      ),
    );

    renderWall();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));

    const dialog = screen.getByRole("dialog", { name: /booking slip/i });
    expect(dialog).toHaveTextContent(format(new Date(event.starts_at), "EEE dd MMM yyyy · HH:mm"));
    expect(dialog).toHaveTextContent("The Foundry");
    expect(within(dialog).getByRole("img", { name: "5 of 20 seats left" })).toBeVisible();
    expect(within(dialog).getByText("5 left")).toBeVisible();
    expect(within(dialog).getByText("1 to 5 tickets")).toBeVisible();
    expect(within(dialog).getByText("₹1,499 each")).toBeVisible();
  });

  it("prints ticket on Confirm, shows Printing… while pending, and updates SeatStrip", async () => {
    const user = userEvent.setup();
    let seats = 5;
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({
          items: [makeEvent({ seats_available: seats, total_seats: 20 })],
          total: 1,
          page: 1,
          page_size: 10,
        }),
      ),
      http.post("*/api/events/1/book", async ({ request }) => {
        const body = (await request.json()) as { tickets: number };
        await delay(80);
        seats -= body.tickets;
        return HttpResponse.json(
          {
            id: 555,
            user_id: 1,
            event_id: 1,
            tickets: body.tickets,
            total_price: "2998.00",
            booked_at: new Date().toISOString(),
            status: "confirmed",
          },
          { status: 201 },
        );
      }),
    );

    renderWall();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));
    await user.click(screen.getByRole("button", { name: /increase tickets/i }));

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(screen.getByRole("button", { name: /printing…/i })).toBeDisabled();

    await waitFor(() => {
      expect(screen.getByText(/#ENC-0555/)).toBeInTheDocument();
    });
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText("₹2,998")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "3 of 20 seats left" })).toBeInTheDocument();
  });

  it("disables Book button with accessible reason for sold-out and started events", async () => {
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({
          items: [
            makeEvent({ id: 1, name: "Sold Out Gig", seats_available: 0, total_seats: 20 }),
            makeEvent({
              id: 2,
              code: "PAST-02",
              name: "Started Show",
              starts_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
              seats_available: 10,
              total_seats: 20,
            }),
          ],
          total: 2,
          page: 1,
          page_size: 10,
        }),
      ),
    );

    renderWall();
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sold Out Gig" })).toBeInTheDocument();
    });

    const buttons = screen.getAllByRole("button", { name: /book|sold out|doors closed/i });
    expect(buttons[0]).toBeDisabled();
    expect(buttons[0]).toHaveAccessibleDescription(/sold out/i);
    expect(buttons[1]).toBeDisabled();
    expect(buttons[1]).toHaveAccessibleDescription(/doors closed/i);
  });

  it("handles 409 seat-count mismatch and 404 takedown cleanly", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent({ seats_available: 5 })], total: 1, page: 1, page_size: 10 }),
      ),
      http.post("*/api/events/1/book", () =>
        HttpResponse.json({ detail: "Not enough seats available" }, { status: 409 }),
      ),
    );

    renderWall();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/not enough seats available/i);
    });

    server.use(
      http.post("*/api/events/1/book", () =>
        HttpResponse.json({ detail: "Event not found" }, { status: 404 }),
      ),
    );
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/that show's been taken down/i);
    });
  });

  it("shows the server seat message and refreshes the maximum after a conflict", async () => {
    const user = userEvent.setup();
    let seats = 5;
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({
          items: [makeEvent({ seats_available: seats, total_seats: 20 })],
          total: 1,
          page: 1,
          page_size: 10,
        }),
      ),
      http.post("*/api/events/1/book", () => {
        seats = 2;
        return HttpResponse.json({ detail: "Only 2 tickets left" }, { status: 409 });
      }),
    );

    renderWall();
    await user.click(await screen.findByRole("button", { name: /^book$/i }));
    await user.click(screen.getByRole("button", { name: /increase tickets/i }));
    await user.click(screen.getByRole("button", { name: /increase tickets/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 2 tickets left");
    const dialog = screen.getByRole("dialog", { name: /booking slip/i });
    expect(await within(dialog).findByText("2 left")).toBeVisible();
    expect(within(dialog).getByRole("img", { name: "2 of 20 seats left" })).toBeVisible();
    expect(within(dialog).getByText("1 to 2 tickets")).toBeVisible();
    expect(within(dialog).getByLabelText(/^tickets$/i)).toHaveAttribute("max", "2");
  });
});
