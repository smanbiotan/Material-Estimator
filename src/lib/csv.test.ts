import { describe, expect, it } from "vitest";
import { buildBudgetCsv, csvCell } from "./csv.ts";
import { computeProject, type LineInput } from "./engine.ts";
import { centavosToPlain } from "./money.ts";

const line = (over: Partial<LineInput>): LineInput => ({
  id: 1,
  category: "Concrete Works",
  workItemName: "Slab, 2F",
  description: "Cement (40 kg)",
  materialName: 'Cement "Type 1"',
  unit: "bag",
  quantityMilli: 21_600,
  countable: true,
  listPriceCentavos: 26_000,
  priceOverrideCentavos: null,
  materialDefaultWastageBp: 500,
  wastageBp: null,
  markupBp: null,
  escalationBp: null,
  ...over,
});

describe("csvCell", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("x\ny")).toBe('"x\ny"');
  });
  it("leaves plain values alone", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell(12.5)).toBe("12.5");
    expect(csvCell(null)).toBe("");
  });
});

describe("buildBudgetCsv", () => {
  const totals = computeProject(
    [line({ id: 1 }), line({ id: 2, category: "Tile Works", description: "Tiles", unit: "pc", quantityMilli: 167_000, listPriceCentavos: 9_500 })],
    { globalWastageBp: null, globalMarkupBp: 1000, globalEscalationBp: 300, contingencyBp: 500 },
  );
  const csv = buildBudgetCsv({ name: "Demo", location: null, isSample: true }, totals, "PHP", new Date("2026-11-22"));
  const rows = csv.replace(/^﻿/, "").trim().split("\r\n");

  it("contains every total exactly as computed", () => {
    expect(rows).toContain(`Grand total,${centavosToPlain(totals.grandTotalCentavos)}`);
    expect(rows).toContain(`Adjusted subtotal,${centavosToPlain(totals.adjustedCentavos)}`);
    expect(rows).toContain(`Contingency (5%),${centavosToPlain(totals.contingencyCentavos)}`);
    expect(rows.some((r) => r.startsWith("Concrete Works subtotal") && r.endsWith(`${centavosToPlain(totals.categories[0].differenceCentavos)}`))).toBe(true);
  });
  it("escapes text and flags sample data", () => {
    expect(csv).toContain('"Slab, 2F"');
    expect(csv).toContain('"Cement ""Type 1"""');
    expect(csv).toContain("Sample data – not current market prices");
    expect(csv.startsWith("﻿")).toBe(true);
  });
  it("line amounts in the file add up to the grand total", () => {
    const header = rows.findIndex((r) => r.startsWith("Category,"));
    const dataRows = rows.slice(header + 1).filter((r) => r && !r.includes("subtotal") && r.split(",").length > 10);
    // adjusted cost is the second-to-last column; parse as centavos without floats
    const sum = dataRows.reduce((s, r) => s + Number(r.split(",").at(-2)!.replace(".", "")), 0);
    expect(sum).toBe(totals.adjustedCentavos);
  });
});
