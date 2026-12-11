import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("renders children and fires onClick when enabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button variant="vermilion" onClick={onClick} aria-label="Book tickets">
        Book
      </Button>,
    );

    const btn = screen.getByRole("button", { name: "Book tickets" });
    expect(btn).toBeEnabled();
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is natively disabled and ignores clicks when disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button variant="ink" disabled onClick={onClick}>
        Confirm
      </Button>,
    );

    const btn = screen.getByRole("button", { name: "Confirm" });
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is disabled, shows loading label, and prevents clicks when loading", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button variant="ghost" loading loadingLabel="Printing…" onClick={onClick}>
        Confirm
      </Button>,
    );

    const btn = screen.getByRole("button", { name: "Printing…" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});
