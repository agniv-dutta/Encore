const CURRENCY_CONFIG: Record<string, { currency: string; locale: string }> = {
  "₹": { currency: "INR", locale: "en-IN" },
  INR: { currency: "INR", locale: "en-IN" },
  $: { currency: "USD", locale: "en-US" },
  USD: { currency: "USD", locale: "en-US" },
  "€": { currency: "EUR", locale: "en-IE" },
  EUR: { currency: "EUR", locale: "en-IE" },
  "£": { currency: "GBP", locale: "en-GB" },
  GBP: { currency: "GBP", locale: "en-GB" },
};

function getCurrencySymbol(): string {
  return (import.meta.env.VITE_CURRENCY as string | undefined) ?? "₹";
}

export function parsePrice(decimalString: string): number {
  const trimmed = decimalString.trim();
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");
  const whole = Number.parseInt(wholePart || "0", 10);
  const frac = Number.parseInt(fracPart.padEnd(2, "0").slice(0, 2), 10);
  if (Number.isNaN(whole) || Number.isNaN(frac)) {
    return 0;
  }
  const minor = whole * 100 + frac;
  return negative ? -minor : minor;
}

export function multiplyMinorUnits(minorUnits: number, quantity: number): number {
  return Math.trunc(minorUnits) * Math.trunc(quantity);
}

export function formatMinorUnits(minorUnits: number): string {
  const symbol = getCurrencySymbol();
  const config = CURRENCY_CONFIG[symbol];
  const sign = minorUnits < 0 ? "-" : "";
  const absMinor = Math.abs(Math.trunc(minorUnits));
  if (absMinor === 0) {
    return "Free";
  }
  const whole = Math.floor(absMinor / 100);
  const cents = absMinor % 100;
  const hasPaise = cents !== 0;
  const fractionDigits = hasPaise ? 2 : 0;
  const numeric = Number(`${whole}.${String(cents).padStart(2, "0")}`);

  if (config) {
    const formatted = new Intl.NumberFormat(config.locale, {
      style: "currency",
      currency: config.currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(numeric);
    return `${sign}${formatted}`;
  }

  const formattedNumber = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(numeric);
  return `${sign}${symbol}${formattedNumber}`;
}

export function formatPrice(value: number | string): string {
  const minor = typeof value === "string" ? parsePrice(value) : value;
  return formatMinorUnits(minor);
}
