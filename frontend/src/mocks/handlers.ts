import { http, HttpResponse, type HttpHandler } from "msw";
import type {
  BookingCreate,
  BookingMeRead,
  BookingRead,
  EventAddSeats,
  EventCreate,
  EventRead,
  EventUpdate,
  LoginRequest,
  RegisterRequest,
} from "@/lib/api";

function makeMockJwt(sub: string, role: "user" | "admin"): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub,
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

export const defaultMockEvents: EventRead[] = [
  {
    id: 1,
    code: "JAZZ-01",
    name: "Midnight Brass Quartet",
    venue: "The Foundry",
    category: "concert",
    starts_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    ticket_price: "1499.00",
    total_seats: 80,
    seats_available: 32,
    created_at: new Date().toISOString(),
    is_sold_out: false,
    has_started: false,
  },
  {
    id: 2,
    code: "CONF-02",
    name: "Systems & Craft Symposium",
    venue: "Exchange Hall",
    category: "conference",
    starts_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    ticket_price: "2499.00",
    total_seats: 120,
    seats_available: 0,
    created_at: new Date().toISOString(),
    is_sold_out: true,
    has_started: false,
  },
];

export const defaultMockBookings: BookingMeRead[] = [
  {
    id: 101,
    user_id: 1,
    event_id: 1,
    tickets: 2,
    total_price: "2998.00",
    booked_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    status: "confirmed",
    event: {
      name: "Midnight Brass Quartet",
      venue: "The Foundry",
      category: defaultMockEvents[0]!.category,
      starts_at: defaultMockEvents[0]!.starts_at,
    },
    can_cancel: true,
  },
];

export const handlers: HttpHandler[] = [
  http.post("*/api/auth/register", async ({ request }) => {
    const body = (await request.json()) as RegisterRequest;
    if (body.email === "taken@example.com") {
      return HttpResponse.json({ detail: "Email already registered" }, { status: 409 });
    }
    return HttpResponse.json(
      {
        id: 2,
        email: body.email,
        full_name: body.full_name,
        role: "user",
        created_at: new Date().toISOString(),
      },
      { status: 201 },
    );
  }),

  http.post("*/api/auth/login", async ({ request }) => {
    const body = (await request.json()) as LoginRequest;
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Invalid email or password" }, { status: 401 });
    }
    const role = body.email.includes("admin") ? "admin" : "user";
    return HttpResponse.json({
      access_token: makeMockJwt("1", role),
      token_type: "bearer",
    });
  }),

  http.get("*/api/auth/me", ({ request }) => {
    const header = request.headers.get("Authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const payload = token.split(".")[1];
    if (!payload) {
      return HttpResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }
    const parsedPayload: unknown = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    );
    const claims =
      typeof parsedPayload === "object" && parsedPayload !== null
        ? (parsedPayload as Record<string, unknown>)
        : {};
    return HttpResponse.json({
      id: Number(claims.sub ?? 1),
      email: "reader@example.com",
      full_name: "Reader",
      role: claims.role === "admin" ? "admin" : "user",
      created_at: new Date().toISOString(),
    });
  }),

  http.get("*/api/events", ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("page_size") ?? "10");
    const offset = (page - 1) * pageSize;
    return HttpResponse.json({
      items: defaultMockEvents.slice(offset, offset + pageSize),
      total: defaultMockEvents.length,
      page,
      page_size: pageSize,
    });
  }),

  http.get("*/api/events/search", ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("page_size") ?? "10");
    const q = url.searchParams.get("q")?.toLowerCase() ?? "";
    const category = url.searchParams.get("category");
    const filtered = defaultMockEvents.filter((ev) => {
      if (q && !ev.name.toLowerCase().includes(q) && !ev.venue.toLowerCase().includes(q)) {
        return false;
      }
      if (category && ev.category !== category) {
        return false;
      }
      return true;
    });
    const offset = (page - 1) * pageSize;
    return HttpResponse.json({
      items: filtered.slice(offset, offset + pageSize),
      total: filtered.length,
      page,
      page_size: pageSize,
    });
  }),

  http.post("*/api/events/:id/book", async ({ params, request }) => {
    const eventId = Number(params.id);
    const event = defaultMockEvents.find((ev) => ev.id === eventId);
    if (!event) {
      return HttpResponse.json({ detail: "Event not found" }, { status: 404 });
    }
    const body = (await request.json()) as BookingCreate;
    if (body.tickets > event.seats_available) {
      return HttpResponse.json({ detail: "Not enough seats available" }, { status: 409 });
    }
    const booking: BookingRead = {
      id: 200,
      user_id: 1,
      event_id: eventId,
      tickets: body.tickets,
      total_price: (Number(event.ticket_price) * body.tickets).toFixed(2),
      booked_at: new Date().toISOString(),
      status: "confirmed",
    };
    return HttpResponse.json(booking, { status: 201 });
  }),

  http.post("*/api/events/:id/add-seats", async ({ params, request }) => {
    const eventId = Number(params.id);
    const event = defaultMockEvents.find((ev) => ev.id === eventId);
    if (!event) {
      return HttpResponse.json({ detail: "Event not found" }, { status: 404 });
    }
    const body = (await request.json()) as EventAddSeats;
    const seatsAvailable = event.seats_available + body.seats;
    return HttpResponse.json({
      ...event,
      total_seats: event.total_seats + body.seats,
      seats_available: seatsAvailable,
      is_sold_out: seatsAvailable <= 0,
    });
  }),

  http.post("*/api/events", async ({ request }) => {
    const body = (await request.json()) as EventCreate;
    return HttpResponse.json(
      {
        id: 99,
        ...body,
        code: body.code.trim().toUpperCase(),
        seats_available: body.total_seats,
        created_at: new Date().toISOString(),
        is_sold_out: body.total_seats <= 0,
        has_started: false,
      },
      { status: 201 },
    );
  }),

  http.put("*/api/events/:id", async ({ params, request }) => {
    const eventId = Number(params.id);
    const event = defaultMockEvents.find((ev) => ev.id === eventId);
    if (!event) {
      return HttpResponse.json({ detail: "Event not found" }, { status: 404 });
    }
    const body = (await request.json()) as EventUpdate;
    return HttpResponse.json({ ...event, ...body });
  }),

  http.delete("*/api/events/:id", () => new HttpResponse(null, { status: 204 })),

  http.get("*/api/bookings/me", () => HttpResponse.json(defaultMockBookings)),

  http.post("*/api/bookings/:id/cancel", ({ params }) => {
    const bookingId = Number(params.id);
    const existing = defaultMockBookings.find((b) => b.id === bookingId);
    if (!existing) {
      return HttpResponse.json({ detail: "Booking not found" }, { status: 404 });
    }
    return HttpResponse.json({
      id: existing.id,
      user_id: existing.user_id,
      event_id: existing.event_id,
      tickets: existing.tickets,
      total_price: existing.total_price,
      booked_at: existing.booked_at,
      status: "cancelled",
    });
  }),
];
