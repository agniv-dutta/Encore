import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { EventRead } from "@/lib/api";
import { EventPoster } from "./EventPoster";

function makeEvent(overrides: Partial<EventRead> = {}): EventRead {
  return {
    id: 7,
    code: "PLAY-007",
    name: "The Long Night",
    venue: "Prithvi Theatre",
    category: "theatre",
    starts_at: "2027-01-12T19:30:00Z",
    ticket_price: "1200.00",
    total_seats: 100,
    seats_available: 12,
    created_at: "2026-12-01T00:00:00Z",
    is_sold_out: false,
    has_started: false,
    ...overrides,
  };
}

function renderPoster(event: EventRead) {
  return render(
    <MemoryRouter>
      <EventPoster event={event} now={new Date("2026-12-12T12:00:00Z")} onBook={() => undefined} />
    </MemoryRouter>,
  );
}

describe("EventPoster Billposter treatment", () => {
  it("uses a stronger desktop overlap and deterministic tilt", () => {
    renderPoster(makeEvent());
    const poster = screen.getByRole("article");

    expect(poster).toHaveClass("deckle-edge");
    expect(poster).toHaveClass("lg:-m-2");
    expect(poster).toHaveClass("hover:z-10");
    expect(Math.abs(Number(poster.getAttribute("data-tilt")))).toBeGreaterThan(1.5);
  });

  it("makes started events visibly bleached while retaining a doors-closed stamp", () => {
    renderPoster(makeEvent({ has_started: true, starts_at: "2026-12-11T19:30:00Z" }));
    const poster = screen.getByRole("article");

    expect(poster).toHaveAttribute("data-event-state", "started");
    expect(poster).toHaveClass("poster-bleached");
    expect(screen.getByText("DOORS CLOSED")).toBeVisible();
  });

  it("keeps sold-out inventory marked with a readable stamp", () => {
    renderPoster(makeEvent({ is_sold_out: true, seats_available: 0 }));
    const poster = screen.getByRole("article");

    expect(poster).toHaveAttribute("data-event-state", "sold-out");
    expect(screen.getByText("SOLD OUT")).toBeVisible();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });

  it("puts the sold-out stamp across the poster without announcing it twice", () => {
    renderPoster(makeEvent({ is_sold_out: true, seats_available: 0 }));

    const stamp = screen.getByText("SOLD OUT");
    const placement = stamp.parentElement;
    expect(placement).toHaveAttribute("data-stamp-placement", "center");
    expect(placement).toHaveAttribute("aria-hidden", "true");
    expect(stamp).toHaveClass("text-2xl");
  });

  it("names the reason on disabled book controls", () => {
    const { unmount } = renderPoster(makeEvent({ is_sold_out: true, seats_available: 0 }));
    const soldOut = screen.getByRole("button", { name: "Sold out" });
    expect(soldOut).toBeDisabled();
    expect(soldOut).toHaveAccessibleDescription("Sold out");
    unmount();

    renderPoster(makeEvent({ has_started: true, starts_at: "2026-12-11T19:30:00Z" }));
    const doorsClosed = screen.getByRole("button", { name: "Doors closed" });
    expect(doorsClosed).toBeDisabled();
    expect(doorsClosed).toHaveAccessibleDescription("Doors closed");
    unmount();

    renderPoster(makeEvent());
    expect(screen.getByRole("button", { name: "Book" })).toBeEnabled();
  });

  it("clamps long titles and venues while keeping the full text available", () => {
    const longName =
      "An Uncommonly Long Evening of Songs, Stories, Sea Air, Small Miracles and Many Other Things";
    const longVenue =
      "The Grand Ballroom at the Historic Harbour View Hotel and Cultural Centre, overlooking the promenade";

    renderPoster(makeEvent({ name: longName, venue: longVenue }));

    const link = screen.getByRole("link", { name: longName });
    const venue = screen.getByText(longVenue);

    expect(link).toHaveAttribute("title", longName);
    expect(link).toHaveClass("line-clamp-3");
    expect(venue).toHaveClass("line-clamp-2");
    expect(link.textContent).toBe(longName);
  });

  it("shows the remaining seat count and flags the last seats", () => {
    const { unmount } = renderPoster(makeEvent({ total_seats: 100, seats_available: 12 }));
    expect(screen.getByText("12 left")).toBeVisible();
    expect(screen.getByRole("img", { name: "12 of 100 seats left" })).toBeVisible();
    unmount();

    renderPoster(makeEvent({ total_seats: 100, seats_available: 8 }));
    expect(screen.getByText("Last 8 seats")).toBeVisible();
  });

  it("always renders the price, seat strip and booking control together", () => {
    renderPoster(makeEvent());

    const poster = screen.getByRole("article");
    expect(poster).toHaveTextContent("₹1,200.00");
    expect(poster).toContainElement(screen.getByRole("img", { name: / seats left/ }));
    expect(screen.getByRole("button", { name: "Book" })).toBeVisible();
  });
});
