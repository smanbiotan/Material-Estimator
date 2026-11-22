import { describe, expect, it } from "vitest";
import { computeLine, computeProject, type LineInput, type ProjectAdjustments } from "./engine.ts";
import { DEFAULT_WASTAGE_BP, defaultsMap } from "./defaults.ts";
import { SAMPLE_MATERIALS, SAMPLE_PROJECT } from "./sample-data.ts";
import { takeoff, type WorkItemType } from "./formulas/takeoff.ts";

const PROJECT: ProjectAdjustments = { globalWastageBp: null, globalMarkupBp: 1000, globalEscalationBp: 300, contingencyBp: 500 };

function line(over: Partial<LineInput> = {}): LineInput {
  return {
    id: 1,
    category: "Concrete Works",
    workItemName: "Slab",
    description: "Cement",
    materialName: "Cement",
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
  };
}

describe("computeLine – order of operations", () => {
  it("countable: 21.6 bags +5% = 22.68 → 23 bags; cost × 1.03 × 1.10", () => {
    const r = computeLine(line(), PROJECT);
    expect(r.adjustedQuantityMilli).toBe(23_000);
    expect(r.baseCentavos).toBe(561_600); // 21.6 × 260.00
    expect(r.adjustedCentavos).toBe(677_534); // 23 × 260 × 1.03 × 1.10 = 6,775.34
    expect(r.differenceCentavos).toBe(115_934);
  });
  it("non-countable: 4 m³ sand +5% = 4.2 m³ (not rounded)", () => {
    const r = computeLine(line({ quantityMilli: 4_000, countable: false, listPriceCentavos: 120_000 }), PROJECT);
    expect(r.adjustedQuantityMilli).toBe(4_200);
    expect(r.baseCentavos).toBe(480_000);
    expect(r.adjustedCentavos).toBe(571_032); // 4.2 × 1200 × 1.133
  });
  it("exact whole-unit result is not rounded up further", () => {
    // 20 pcs × 1.05 = 21 exactly
    const r = computeLine(line({ quantityMilli: 20_000 }), { ...PROJECT, globalMarkupBp: 0, globalEscalationBp: 0 });
    expect(r.adjustedQuantityMilli).toBe(21_000);
    expect(r.adjustedCentavos).toBe(546_000);
  });
  it("zero quantity and zero price give zero", () => {
    expect(computeLine(line({ quantityMilli: 0 }), PROJECT)).toMatchObject({ baseCentavos: 0, adjustedCentavos: 0, adjustedQuantityMilli: 0 });
    expect(computeLine(line({ listPriceCentavos: 0 }), PROJECT)).toMatchObject({ baseCentavos: 0, adjustedCentavos: 0 });
  });
  it("rounds half-up to whole centavos only at the line amount", () => {
    // 0.5 unit × 1 centavo = 0.5 → 1 centavo
    const r = computeLine(line({ quantityMilli: 500, countable: false, listPriceCentavos: 1 }), { ...PROJECT, globalMarkupBp: 0, globalEscalationBp: 0, globalWastageBp: 0 });
    expect(r.baseCentavos).toBe(1);
    // 0.499 unit × 1 centavo → 0
    expect(computeLine(line({ quantityMilli: 499, countable: false, listPriceCentavos: 1 }), PROJECT).baseCentavos).toBe(0);
  });
  it("negative escalation (price drop) reduces cost", () => {
    const r = computeLine(line({ quantityMilli: 10_000, escalationBp: -1000, markupBp: 0, wastageBp: 0 }), PROJECT);
    expect(r.adjustedCentavos).toBe(234_000);
    expect(r.differenceCentavos).toBe(-26_000);
  });
  it("rejects invalid inputs", () => {
    expect(() => computeLine(line({ quantityMilli: 1.5 }), PROJECT)).toThrow();
    expect(() => computeLine(line({ wastageBp: -1 }), PROJECT)).toThrow();
    expect(() => computeLine(line({ markupBp: -10_000 }), PROJECT)).toThrow();
  });
});

describe("override vs global precedence", () => {
  it("wastage: line → project → material default", () => {
    expect(computeLine(line(), PROJECT)).toMatchObject({ wastageBp: 500, wastageSource: "material" });
    expect(computeLine(line(), { ...PROJECT, globalWastageBp: 800 })).toMatchObject({ wastageBp: 800, wastageSource: "project" });
    expect(computeLine(line({ wastageBp: 0 }), { ...PROJECT, globalWastageBp: 800 })).toMatchObject({ wastageBp: 0, wastageSource: "line" });
  });
  it("markup and escalation: line → project", () => {
    expect(computeLine(line(), PROJECT)).toMatchObject({ markupBp: 1000, markupSource: "project", escalationBp: 300, escalationSource: "project" });
    expect(computeLine(line({ markupBp: 0, escalationBp: 700 }), PROJECT)).toMatchObject({ markupBp: 0, markupSource: "line", escalationBp: 700, escalationSource: "line" });
  });
  it("price: manual override → price list → none", () => {
    expect(computeLine(line(), PROJECT)).toMatchObject({ unitPriceCentavos: 26_000, priceSource: "list" });
    expect(computeLine(line({ priceOverrideCentavos: 25_000 }), PROJECT)).toMatchObject({ unitPriceCentavos: 25_000, priceSource: "manual" });
    expect(computeLine(line({ listPriceCentavos: null }), PROJECT)).toMatchObject({ unitPriceCentavos: 0, priceSource: "none" });
  });
});

describe("computeProject – totals reconcile exactly", () => {
  it("groups by category and adds contingency on the adjusted subtotal", () => {
    const t = computeProject(
      [
        line({ id: 1 }),
        line({ id: 2, quantityMilli: 4_000, countable: false, listPriceCentavos: 120_000 }),
        line({ id: 3, category: "Tile Works", quantityMilli: 167_000, listPriceCentavos: 9_500, materialDefaultWastageBp: 1000 }),
      ],
      PROJECT,
    );
    expect(t.categories.map((c) => c.category)).toEqual(["Concrete Works", "Tile Works"]);
    expect(t.categories[0].adjustedCentavos).toBe(677_534 + 571_032);
    // tiles: 167 × 1.10 = 183.7 → 184 pcs × 95.00 × 1.133 = 19,804.84
    expect(t.categories[1].adjustedCentavos).toBe(1_980_484);
    expect(t.adjustedCentavos).toBe(677_534 + 571_032 + 1_980_484);
    expect(t.contingencyCentavos).toBe(161_453); // 3,229,050 × 5% = 161,452.5 → 161,453 (half-up)
    expect(t.grandTotalCentavos).toBe(t.adjustedCentavos + t.contingencyCentavos);
  });

  it("sum of line amounts always equals the project totals (randomised)", () => {
    let seed = 42;
    const rand = (n: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
      return seed % n;
    };
    for (let run = 0; run < 50; run++) {
      const lines = Array.from({ length: 1 + rand(30) }, (_, i) =>
        line({
          id: i,
          category: ["A", "B", "C"][rand(3)],
          quantityMilli: rand(5_000_000),
          countable: rand(2) === 0,
          listPriceCentavos: rand(10_000_000),
          wastageBp: rand(2) ? null : rand(3000),
          markupBp: rand(2) ? null : rand(5000),
          escalationBp: rand(2) ? null : rand(4000) - 2000,
        }),
      );
      const t = computeProject(lines, { globalWastageBp: rand(2) ? null : rand(2000), globalMarkupBp: rand(3000), globalEscalationBp: rand(2000), contingencyBp: rand(2000) });
      const all = t.categories.flatMap((c) => c.lines);
      expect(all.reduce((s, l) => s + l.adjustedCentavos, 0)).toBe(t.adjustedCentavos);
      expect(all.reduce((s, l) => s + l.baseCentavos, 0)).toBe(t.baseCentavos);
      expect(t.categories.reduce((s, c) => s + c.differenceCentavos, 0)).toBe(t.differenceCentavos);
      expect(t.grandTotalCentavos).toBe(t.adjustedCentavos + t.contingencyCentavos);
      for (const l of all) expect(Number.isSafeInteger(l.adjustedCentavos)).toBe(true);
    }
  });

  it("empty project totals to zero", () => {
    expect(computeProject([], PROJECT)).toMatchObject({ baseCentavos: 0, adjustedCentavos: 0, contingencyCentavos: 0, grandTotalCentavos: 0 });
  });
});

describe("seeded sample project", () => {
  const D = defaultsMap();
  const latest = new Map(
    SAMPLE_MATERIALS.map((m) => [m.code, { m, price: [...m.prices].sort((a, b) => a.monthsAgo - b.monthsAgo)[0].centavos }]),
  );
  const lines: LineInput[] = SAMPLE_PROJECT.workItems.flatMap((wi, wIdx) =>
    takeoff(wi.type as WorkItemType, wi.params, D).lines.map((l, i) => {
      const mat = latest.get(l.defaultMaterialCode);
      return {
        id: `${wIdx}-${i}`,
        category: wi.category,
        workItemName: wi.name,
        description: l.description,
        materialName: mat?.m.name ?? null,
        unit: l.unit,
        quantityMilli: l.quantityMilli,
        countable: mat?.m.countable ?? false,
        listPriceCentavos: mat?.price ?? null,
        priceOverrideCentavos: null,
        materialDefaultWastageBp: mat ? DEFAULT_WASTAGE_BP[mat.m.category] : 500,
        wastageBp: null,
        markupBp: null,
        escalationBp: null,
      };
    }),
  );
  const globals: ProjectAdjustments = {
    globalWastageBp: SAMPLE_PROJECT.globalWastageBp,
    globalMarkupBp: SAMPLE_PROJECT.globalMarkupBp,
    globalEscalationBp: SAMPLE_PROJECT.globalEscalationBp,
    contingencyBp: SAMPLE_PROJECT.contingencyBp,
  };

  it("every seeded line has a priced material", () => {
    expect(lines.length).toBe(20);
    for (const l of lines) expect(l.listPriceCentavos).not.toBeNull();
  });

  it("changing one line's wastage and the global escalation updates line, category and grand totals", () => {
    const before = computeProject(lines, globals);
    const tileIdx = lines.findIndex((l) => l.description.startsWith("Floor tile"));
    const edited = lines.map((l, i) => (i === tileIdx ? { ...l, wastageBp: 1500 } : l));
    const after = computeProject(edited, { ...globals, globalEscalationBp: 800 });

    const tileBefore = before.categories.find((c) => c.category === "Tile Works")!;
    const tileAfter = after.categories.find((c) => c.category === "Tile Works")!;
    expect(tileAfter.lines[0].wastageBp).toBe(1500);
    expect(tileAfter.lines[0].adjustedQuantityMilli).toBe(193_000); // 167 × 1.15 = 192.05 → 193
    expect(tileAfter.lines[0].adjustedCentavos).toBeGreaterThan(tileBefore.lines[0].adjustedCentavos);
    expect(tileAfter.adjustedCentavos).toBeGreaterThan(tileBefore.adjustedCentavos);
    // escalation change moves every category, not only tiles
    for (const c of after.categories) {
      const b = before.categories.find((x) => x.category === c.category)!;
      expect(c.adjustedCentavos).toBeGreaterThan(b.adjustedCentavos);
      expect(c.baseCentavos).toBe(b.baseCentavos); // base cost ignores adjustments
    }
    expect(after.grandTotalCentavos).toBeGreaterThan(before.grandTotalCentavos);
    expect(after.grandTotalCentavos).toBe(after.adjustedCentavos + after.contingencyCentavos);
  });
});
