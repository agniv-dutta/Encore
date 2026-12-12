import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDocumentTitle } from "./useDocumentTitle";

describe("useDocumentTitle", () => {
  it("sets the document title for the active route", () => {
    renderHook(() => useDocumentTitle("The Wall · Encore"));
    expect(document.title).toBe("The Wall · Encore");
  });
});
