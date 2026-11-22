import { describe, expect, it } from "vitest";
import { latestEffectivePrice } from "./prices.ts";

const asOf = new Date("2026-11-22T00:00:00Z");

describe("latestEffectivePrice", () => {
  it("picks the most recent effective row", () => {
    const rows = [
      { id: 1, unitPriceCentavos: 100, effectiveDate: "2026-01-01" },
      { id: 2, unitPriceCentavos: 200, effectiveDate: "2026-06-01" },
    ];
    expect(latestEffectivePrice(rows, asOf)?.unitPriceCentavos).toBe(200);
  });
  it("ignores future-dated prices", () => {
    const rows = [
      { id: 1, unitPriceCentavos: 100, effectiveDate: "2026-01-01" },
      { id: 2, unitPriceCentavos: 999, effectiveDate: "2027-01-01" },
    ];
    expect(latestEffectivePrice(rows, asOf)?.unitPriceCentavos).toBe(100);
  });
  it("same date → the later-added row wins; empty list → null", () => {
    const rows = [
      { id: 5, unitPriceCentavos: 300, effectiveDate: "2026-06-01" },
      { id: 4, unitPriceCentavos: 250, effectiveDate: "2026-06-01" },
    ];
    expect(latestEffectivePrice(rows, asOf)?.id).toBe(5);
    expect(latestEffectivePrice([], asOf)).toBeNull();
  });
});
