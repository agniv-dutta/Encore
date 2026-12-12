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
      starts_at: "2027-01-12T19:30:00Z",
    },
    can_cancel: true,
    ...overrides,
  };
}

describe("BookingTicket detachable stub", () => {
  it("renders a perforated detachable stub and tears it into a VOID state when cancelled", () => {
    const onCancel = async () => undefined;
    const { rerender } = render(
      <BookingTicket booking={makeBooking()} isCancelling={false} onCancel={onCancel} />,
    );
    const validTicket = screen.getByRole("article");
    expect(validTicket).toHaveAttribute("data-ticket-state", "valid");
    expect(validTicket.querySelector("[data-ticket-stub]")).toBeInTheDocument();
    expect(validTicket.querySelector("[data-ticket-perforation]")).toBeInTheDocument();

    rerender(
      <BookingTicket
        booking={makeBooking({ status: "cancelled", can_cancel: false })}
        isCancelling={false}
        onCancel={onCancel}
      />,
    );
    const voidTicket = screen.getByRole("article");
    expect(voidTicket).toHaveAttribute("data-ticket-state", "void");
    expect(voidTicket).toHaveClass("ticket-torn");
    expect(voidTicket.querySelector("[data-ticket-stub]")).toHaveClass("ticket-stub-torn");
    expect(screen.getByText("VOID")).toBeVisible();
  });
});
