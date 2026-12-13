import { describe, expect, it } from "vitest";
import { formatPrice, multiplyMinorUnits, parsePrice } from "./format";

describe("money helpers", () => {
  it("parses decimal wire strings into integer minor units without float drift", () => {
    expect(parsePrice("1499.00")).toBe(149900);
    expect(parsePrice("19.99")).toBe(1999);
    expect(parsePrice("0.10")).toBe(10);
    expect(parsePrice("500")).toBe(50000);
    expect(parsePrice("19.5")).toBe(1950);
  });

  it("computes totals in integer minor units without float error", () => {
    const unit = parsePrice("19.99");
    expect(multiplyMinorUnits(unit, 3)).toBe(5997);
    expect(multiplyMinorUnits(parsePrice("0.10"), 3)).toBe(30);
  });

  it("formats minor units or decimal strings with currency symbol", () => {
    expect(formatPrice(149900)).toBe("₹1,499");
    expect(formatPrice("1499.00")).toBe("₹1,499");
    expect(formatPrice(5997)).toBe("₹59.97");
    expect(formatPrice(0)).toBe("Free");
    expect(formatPrice("0.00")).toBe("Free");
  });

  it("drops whole-rupee decimals but keeps paise when present", () => {
    expect(formatPrice("850.00")).toBe("₹850");
    expect(formatPrice("850.50")).toBe("₹850.50");
    expect(formatPrice(1500000)).toBe("₹15,000");
  });
});
