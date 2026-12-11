import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field } from "./Field";

describe("Field", () => {
  it("associates label and hint with the control via htmlFor and aria-describedby", () => {
    render(
      <Field label="Venue" hint="Include city or hall">
        <input type="text" />
      </Field>,
    );

    const input = screen.getByLabelText("Venue");
    expect(input).toHaveAccessibleDescription("Include city or hall");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("announces errors with role alert and marks the control invalid", () => {
    render(
      <Field label="Email" hint="Used for your stub" error="Invalid email address">
        <input type="email" />
      </Field>,
    );

    const input = screen.getByLabelText("Email");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Invalid email address");
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription(/Invalid email address/);
    expect(input).toHaveAccessibleDescription(/Used for your stub/);
  });
});
