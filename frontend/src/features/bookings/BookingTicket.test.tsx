import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { BookingMeRead } from "@/lib/api";
import { BookingTicket } from "./BookingTicket";

function makeBooking(overrides: Partial<BookingMeRead> = {}): BookingMeRead {
  return {
    id: 37,
    user_id: 3,
    event_id: 9,
    tickets: 2,
    total_price: "2400.00",
    booked_at: "2026-12-10T12:00:00Z",
    status: "confirmed",
    event: {
      name: "The Long Night",
      venue: "Prithvi Theatre",
      category: "theatre",
      starts_at: "2027-01-12T19:30:00Z",
    },
    can_cancel: true,
    ...overrides,
  };
}

describe("BookingTicket detachable stub", () => {
  it("renders a perforated detachable stub and tears it into a VOID state when cancelled", () => {
    const onCancel = () => Promise.resolve();
    const { rerender } = render(
      <BookingTicket booking={makeBooking()} isCancelling={false} onCancel={onCancel} />,
    );
    const validTicket = screen.getByRole("article");
    expect(validTicket).toHaveAttribute("data-ticket-state", "valid");
    expect(validTicket.querySelector("[data-ticket-stub]")).toBeInTheDocument();
    expect(validTicket.querySelector("[data-ticket-perforation]")).toBeInTheDocument();
    expect(validTicket.querySelector("[data-ticket-half]")).toHaveAttribute(
      "data-ticket-state",
      "valid",
    );

    rerender(
      <BookingTicket
        booking={makeBooking({ status: "cancelled", can_cancel: false })}
        isCancelling={false}
        onCancel={onCancel}
      />,
    );
    const voidTicket = screen.getByRole("article", { name: /cancelled/i });
    expect(voidTicket).toHaveAttribute("data-ticket-state", "void");
    expect(voidTicket).toHaveClass("ticket-torn");
    expect(voidTicket.querySelector("[data-ticket-stub]")).toHaveClass("ticket-stub-torn");
    const halves = voidTicket.querySelectorAll("[data-ticket-half]");
    expect(halves).toHaveLength(2);
    halves.forEach((half) => {
      expect(half).toHaveAttribute("data-ticket-state", "void");
      expect(half).toHaveClass("ticket-void-half");
    });
    expect(screen.getByText("VOID")).toBeVisible();
    expect(screen.getByText(/cancelled/i)).toBeVisible();
    expect(screen.queryByRole("button", { name: /tear up/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it("shows the booked date and time and the same category band as the Wall", () => {
    render(<BookingTicket booking={makeBooking()} isCancelling={false} onCancel={() => Promise.resolve()} />);

    expect(screen.getByText(/booked/i).parentElement).toHaveTextContent(
      /10 Dec 2026 · \d{2}:\d{2}/,
    );
    const band = screen.getByRole("article").querySelector("[data-category-band]");
    expect(band).toHaveAttribute("data-category", "theatre");
    expect(band).toHaveClass("bg-pink", "text-ink");
    expect(band).toHaveTextContent("Theatre");
  });
});
