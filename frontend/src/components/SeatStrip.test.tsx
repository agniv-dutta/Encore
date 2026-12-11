import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SeatStrip } from "./SeatStrip";

describe("SeatStrip", () => {
  it("renders an accessible summary with available and total seats", () => {
    render(<SeatStrip total={20} available={7} />);
    const strip = screen.getByRole("img", { name: "7 of 20 seats left" });
    expect(strip).toBeInTheDocument();
    const seats = strip.querySelectorAll("[data-filled]");
    expect(seats).toHaveLength(20);
    expect(strip.querySelectorAll('[data-filled="true"]')).toHaveLength(7);
    expect(strip.querySelectorAll('[data-filled="false"]')).toHaveLength(13);
  });

  it("caps visual squares at 40 and scales filled ratio proportionally when total > 40", () => {
    render(<SeatStrip total={200} available={50} />);
    const strip = screen.getByRole("img", { name: "50 of 200 seats left" });
    const seats = strip.querySelectorAll("[data-filled]");
    expect(seats).toHaveLength(40);
    expect(strip.querySelectorAll('[data-filled="true"]')).toHaveLength(10);
    expect(strip.querySelectorAll('[data-filled="false"]')).toHaveLength(30);
  });

  it("announces Sold out when 0 seats remain", () => {
    render(<SeatStrip total={40} available={0} />);
    const strip = screen.getByRole("img", { name: "Sold out" });
    expect(strip).toBeInTheDocument();
    expect(strip.querySelectorAll('[data-filled="true"]')).toHaveLength(0);
    expect(strip.querySelectorAll('[data-filled="false"]')).toHaveLength(40);
  });
});
