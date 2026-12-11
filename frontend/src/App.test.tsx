import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders a heading with the Encore wordmark", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: /encore/i })).toBeInTheDocument();
  });
});
