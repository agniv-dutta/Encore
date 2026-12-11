import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Stamp } from "./Stamp";

describe("Stamp", () => {
  it("exposes the stamp text to assistive tech exactly once", () => {
    render(<Stamp text="SOLD OUT" />);
    expect(screen.getAllByText("SOLD OUT")).toHaveLength(1);
    expect(screen.getByText("SOLD OUT")).toBeVisible();
  });

  it("supports an explicit tilt angle", () => {
    render(<Stamp text="DOORS CLOSED" tilt={-8} />);
    const stamp = screen.getByText("DOORS CLOSED").closest("[data-tilt]");
    expect(stamp).toHaveAttribute("data-tilt", "-8");
  });
});
