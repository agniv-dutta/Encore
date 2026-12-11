import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryTag, type EventCategory } from "./CategoryTag";

describe("CategoryTag", () => {
  it.each<[EventCategory, string, string]>([
    ["concert", "Concert", "vermilion"],
    ["conference", "Conference", "pine"],
    ["sports", "Sports", "mustard"],
    ["theatre", "Theatre", "pink"],
  ])("maps %s to label %s, colour token %s, and a non-colour glyph", (category, label, token) => {
    const { container } = render(<CategoryTag category={category} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    const tag = screen.getByText(label).closest("[data-token]");
    expect(tag).toHaveAttribute("data-token", token);
    const glyph = container.querySelector('[aria-hidden="true"]');
    expect(glyph).toBeInTheDocument();
    expect(glyph?.textContent?.trim().length).toBeGreaterThan(0);
  });
});
