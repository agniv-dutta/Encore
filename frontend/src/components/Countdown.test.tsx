import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Countdown } from "./Countdown";

describe("Countdown", () => {
  it("formats events multiple days away as in Xd Yh", () => {
    const now = new Date(2026, 11, 10, 10, 0, 0);
    const to = new Date(2026, 11, 13, 14, 0, 0).toISOString();
    render(<Countdown to={to} now={now} />);
    expect(screen.getByText("in 3d 4h")).toBeInTheDocument();
  });

  it("formats events under 6 hours away as in Xh Ym", () => {
    const now = new Date(2026, 11, 10, 14, 20, 0);
    const to = new Date(2026, 11, 10, 19, 30, 0).toISOString();
    render(<Countdown to={to} now={now} />);
    expect(screen.getByText("in 5h 10m")).toBeInTheDocument();
  });

  it("formats same-day events 6+ hours out as today HH:mm", () => {
    const now = new Date(2026, 11, 10, 9, 0, 0);
    const to = new Date(2026, 11, 10, 19, 30, 0).toISOString();
    render(<Countdown to={to} now={now} />);
    expect(screen.getByText("today 19:30")).toBeInTheDocument();
  });

  it("formats past events as started X ago", () => {
    const now = new Date(2026, 11, 10, 21, 30, 0);
    const to = new Date(2026, 11, 10, 19, 30, 0).toISOString();
    render(<Countdown to={to} now={now} />);
    expect(screen.getByText("started 2h ago")).toBeInTheDocument();
  });
});
