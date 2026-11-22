// Money and percentage helpers.
// Money is integer centavos (minor units). Percentages are integer basis points (1% = 100 bp).
// All exact arithmetic is done with integers / BigInt; floats are never used for money.

/** Divide two BigInts and round half away from zero ("half-up" for positive amounts). */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new Error("Division by zero");
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const negative = numerator < 0n;
  const abs = negative ? -numerator : numerator;
  const q = (abs * 2n + denominator) / (denominator * 2n);
  return negative ? -q : q;
}

/** Ceiling division for non-negative BigInts. */
export function divCeil(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("Denominator must be positive");
  if (numerator <= 0n) return -((-numerator) / denominator);
  return (numerator + denominator - 1n) / denominator;
}

/**
 * Parse a decimal string (e.g. "1,234.50") into an integer with `scale` decimal places,
 * rounding half-up on the first dropped digit. Returns null for invalid input.
 */
export function parseDecimalToInt(input: string | number, scale: number): number | null {
  const s = String(input).trim().replace(/,/g, "");
  if (s === "") return null;
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (m[2] === "" && (m[3] ?? "") === "")) return null;
  const sign = m[1] === "-" ? -1 : 1;
  const whole = m[2] === "" ? "0" : m[2];
  const frac = m[3] ?? "";
  const kept = (frac + "0".repeat(scale)).slice(0, scale);
  const nextDigit = frac.length > scale ? Number(frac[scale]) : 0;
  let value = BigInt(whole) * 10n ** BigInt(scale) + BigInt(kept === "" ? "0" : kept);
  if (nextDigit >= 5) value += 1n;
  const n = Number(value) * sign;
  return Number.isSafeInteger(n) ? n : null;
}

/** "245.50" → 24550 centavos */
export function toCentavos(input: string | number): number | null {
  return parseDecimalToInt(input, 2);
}

/** "5" or "5.25" (percent) → 500 or 525 basis points */
export function percentToBp(input: string | number): number | null {
  return parseDecimalToInt(input, 2);
}

/** 525 → "5.25" (no trailing zeros beyond what is needed) */
export function bpToPercentString(bp: number): string {
  const sign = bp < 0 ? "-" : "";
  const abs = Math.abs(bp);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  if (frac === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
}

/** 24550 → "245.50" (plain, for inputs and CSV) */
export function centavosToPlain(centavos: number): string {
  const sign = centavos < 0 ? "-" : "";
  const abs = Math.abs(centavos);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** 24550 → "₱245.50" using the configured currency. Display only. */
export function formatMoney(centavos: number, currency = "PHP", locale = "en-PH"): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(centavos / 100);
  } catch {
    return `${currency} ${centavosToPlain(centavos)}`;
  }
}

/**
 * Convert a computed quantity to integer thousandths ("milli-units").
 * Rounds half-up at the 3rd decimal; toFixed(6) first removes binary float noise (e.g. 2.0000000004).
 */
export function toMilli(quantity: number): number {
  if (!Number.isFinite(quantity)) throw new Error("Quantity must be a finite number");
  const cleaned = Number(quantity.toFixed(6));
  return Math.sign(cleaned) * Math.round(Math.abs(cleaned) * 1000);
}

export function milliToNumber(milli: number): number {
  return milli / 1000;
}

/** Format a quantity for display with up to 3 decimals. */
export function formatQty(quantity: number, maxDecimals = 3): string {
  return quantity.toLocaleString("en-PH", { maximumFractionDigits: maxDecimals });
}
