import { describe, expect, it } from "vitest";
import { amount, buildBudgetPdf, fit, pdfString, textWidth } from "./pdf.ts";
import { computeProject, type LineInput } from "./engine.ts";

const line = (over: Partial<LineInput>): LineInput => ({
  id: 1,
  category: "Concrete Works",
  workItemName: "Slab (2F)",
  description: "Cement (40 kg)",
  materialName: "Portland cement",
  unit: "m³",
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
const ADJ = { globalWastageBp: null, globalMarkupBp: 1000, globalEscalationBp: 300, contingencyBp: 500 };
const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

describe("text helpers", () => {
  it("escapes PDF special characters and encodes WinAnsi", () => {
    expect(pdfString("a (b) \\c")).toBe("a \\(b\\) \\\\c");
    expect(pdfString("2 m³")).toBe("2 m\\263");
    expect(pdfString("60 × 60")).toBe("60 \\327 60");
    expect(pdfString("₱5")).toBe("PHP 5");
  });
  it("measures and truncates text", () => {
    expect(textWidth("0", "F1", 10)).toBeCloseTo(5.56, 2);
    expect(textWidth("", "F1", 10)).toBe(0);
    const long = "A very long material name that will not fit";
    const cut = fit(long, "F1", 8, 60);
    expect(cut.endsWith("...")).toBe(true);
    expect(textWidth(cut, "F1", 8)).toBeLessThanOrEqual(60);
    expect(fit("short", "F1", 8, 60)).toBe("short");
  });
  it("formats amounts with thousands separators", () => {
    expect(amount(123456789)).toBe("1,234,567.89");
    expect(amount(5)).toBe("0.05");
    expect(amount(-100000)).toBe("-1,000.00");
  });
});

describe("buildBudgetPdf", () => {
  const totals = computeProject([line({ id: 1 }), line({ id: 2, category: "Tile Works", quantityMilli: 167_000, listPriceCentavos: 9_500 })], ADJ);
  const pdf = latin1(buildBudgetPdf({ name: "Demo (test)", location: "Sample City", isSample: true, finalizedAt: "2026-11-22T00:00:00Z" }, totals, "PHP", new Date("2026-11-22")));

  it("is a structurally valid PDF with a correct cross-reference table", () => {
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    const startxref = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(startxref, startxref + 4)).toBe("xref");
    const entries = [...pdf.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    entries.forEach((offset, i) => expect(pdf.slice(offset).startsWith(`${i + 1} 0 obj`)).toBe(true));
    // stream /Length matches the actual stream bytes
    for (const m of pdf.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
      const start = m.index! + m[0].length;
      expect(pdf.slice(start + Number(m[1]), start + Number(m[1]) + 10)).toBe("\nendstream");
    }
  });

  it("contains the same totals as the engine", () => {
    expect(pdf).toContain(`(${amount(totals.grandTotalCentavos)})`);
    expect(pdf).toContain(`(${amount(totals.adjustedCentavos)})`);
    expect(pdf).toContain(`(${amount(totals.contingencyCentavos)})`);
    expect(pdf).toContain("Demo \\(test\\)");
    expect(pdf).toContain("Finalized 2026-11-22");
    expect(pdf).toContain("Sample data");
  });

  it("splits long reports across pages with page numbers", () => {
    const many = Array.from({ length: 120 }, (_, i) => line({ id: i, category: `Cat ${i % 4}` }));
    const big = latin1(buildBudgetPdf({ name: "Big", location: null, isSample: false, finalizedAt: null }, computeProject(many, ADJ), "PHP"));
    const count = Number(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(big)![1]);
    expect(count).toBeGreaterThan(1);
    expect(big).toContain(`(Page ${count} of ${count})`);
    expect(big).toContain("Draft \\(not finalized\\)");
  });
});
