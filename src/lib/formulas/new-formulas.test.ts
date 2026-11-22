import { describe, expect, it } from "vitest";
import { defaultsMap } from "../defaults.ts";
import {
  boardPieces,
  fillVolumeM3,
  plasterTakeoff,
  roofTakeoff,
  screedTakeoff,
  stairVolumeM3,
  takeoff,
  tilePieces,
  wallVolumeM3,
  WORK_ITEM_META,
  WORK_ITEM_TYPES,
} from "./index.ts";

const D = defaultsMap();

describe("plasterTakeoff (Class B mortar, 12 bags + 1.0 m³ sand per m³)", () => {
  it("100 m² at 16 mm → 1.6 m³ → 19.2 bags, 1.6 m³ sand", () => {
    const r = plasterTakeoff({ areaM2: 100, thicknessMm: 16 }, D);
    expect(r.volumeM3).toBeCloseTo(1.6, 9);
    expect(r.cementBags).toBeCloseTo(19.2, 9);
    expect(r.sandM3).toBeCloseTo(1.6, 9);
  });
  it("deducts openings and never goes below zero", () => {
    expect(plasterTakeoff({ areaM2: 50, thicknessMm: 20, openingsM2: 10 }, D).netAreaM2).toBe(40);
    expect(plasterTakeoff({ areaM2: 5, thicknessMm: 20, openingsM2: 10 }, D).cementBags).toBe(0);
  });
  it("zero thickness → zero materials; negative area throws", () => {
    expect(plasterTakeoff({ areaM2: 100, thicknessMm: 0 }, D).cementBags).toBe(0);
    expect(() => plasterTakeoff({ areaM2: -1, thicknessMm: 16 }, D)).toThrow();
  });
});

describe("screedTakeoff", () => {
  it("40 m² at 25 mm → 1 m³ → 12 bags, 1 m³ sand", () => {
    const r = screedTakeoff({ areaM2: 40, thicknessMm: 25 }, D);
    expect(r.volumeM3).toBeCloseTo(1, 9);
    expect(r.cementBags).toBeCloseTo(12, 9);
  });
  it("zero area → zero", () => expect(screedTakeoff({ areaM2: 0, thicknessMm: 25 }, D).sandM3).toBe(0));
  it("thin topping 0.5 m² × 5 mm", () => expect(screedTakeoff({ areaM2: 0.5, thicknessMm: 5 }, D).volumeM3).toBeCloseTo(0.0025, 9));
});

describe("roofTakeoff (0.70 m effective cover width)", () => {
  it("flat roof: 100 m² with 3.05 m sheets → ceil(100 ÷ 2.135) = 47 sheets", () => {
    const r = roofTakeoff({ planAreaM2: 100, pitchDeg: 0, sheetLengthM: 3.05 }, D);
    expect(r.slopeFactor).toBe(1);
    expect(r.sheets).toBe(47);
  });
  it("20° pitch increases area by 1/cos(20°) ≈ 1.0642", () => {
    const r = roofTakeoff({ planAreaM2: 100, pitchDeg: 20, sheetLengthM: 3.05 }, D);
    expect(r.roofAreaM2).toBeCloseTo(106.42, 2);
    expect(r.sheets).toBe(50); // 106.42 ÷ 2.135 = 49.85 → 50
  });
  it("zero area → 0 sheets; steep or zero-length input throws", () => {
    expect(roofTakeoff({ planAreaM2: 0, pitchDeg: 20, sheetLengthM: 2.44 }, D).sheets).toBe(0);
    expect(() => roofTakeoff({ planAreaM2: 10, pitchDeg: 85, sheetLengthM: 2.44 }, D)).toThrow();
    expect(() => roofTakeoff({ planAreaM2: 10, pitchDeg: 20, sheetLengthM: 0 }, D)).toThrow();
  });
});

describe("boardPieces", () => {
  it("50 m² with 1.22 × 2.44 boards → ceil(50 ÷ 2.9768) = 17", () =>
    expect(boardPieces({ areaM2: 50, boardLengthM: 2.44, boardWidthM: 1.22 })).toBe(17));
  it("exact multiple is not over-rounded", () => expect(boardPieces({ areaM2: 8, boardLengthM: 2, boardWidthM: 1 })).toBe(4));
  it("zero area → 0; zero board size throws", () => {
    expect(boardPieces({ areaM2: 0, boardLengthM: 2.44, boardWidthM: 1.22 })).toBe(0);
    expect(() => boardPieces({ areaM2: 5, boardLengthM: 0, boardWidthM: 1.22 })).toThrow();
  });
});

describe("fillVolumeM3", () => {
  it("50 m² × 0.10 m = 5 m³", () => expect(fillVolumeM3({ areaM2: 50, thicknessM: 0.1 })).toBeCloseTo(5, 9));
  it("zero thickness → 0", () => expect(fillVolumeM3({ areaM2: 50, thicknessM: 0 })).toBe(0));
  it("negative thickness throws", () => expect(() => fillVolumeM3({ areaM2: 50, thicknessM: -0.1 })).toThrow());
});

describe("wallVolumeM3", () => {
  it("10 × 3 × 0.2 = 6 m³", () => expect(wallVolumeM3({ lengthM: 10, heightM: 3, thicknessM: 0.2 })).toBeCloseTo(6, 9));
  it("count multiplies", () => expect(wallVolumeM3({ lengthM: 2, heightM: 1, thicknessM: 0.15, count: 4 })).toBeCloseTo(1.2, 9));
  it("zero height → 0", () => expect(wallVolumeM3({ lengthM: 10, heightM: 0, thicknessM: 0.2 })).toBe(0));
});

describe("stairVolumeM3", () => {
  // 16 risers, 1.0 m wide, riser 0.175, tread 0.25, waist 0.15
  // steps = 16 × 0.021875 = 0.35 m³; waist = 16 × √(0.0625 + 0.030625) × 0.15 = 0.732393 m³
  it("typical flight ≈ 1.082393 m³", () =>
    expect(stairVolumeM3({ widthM: 1, steps: 16, riserM: 0.175, treadM: 0.25, waistM: 0.15 })).toBeCloseTo(1.082393, 5));
  it("zero steps → 0", () => expect(stairVolumeM3({ widthM: 1, steps: 0, riserM: 0.175, treadM: 0.25, waistM: 0.15 })).toBe(0));
  it("no waist slab → steps only", () =>
    expect(stairVolumeM3({ widthM: 1, steps: 16, riserM: 0.175, treadM: 0.25, waistM: 0 })).toBeCloseTo(0.35, 9));
});

describe("wall tiles (openings deducted)", () => {
  it("20 m² − 2 m² openings with 60×30 tiles → 100 pcs", () =>
    expect(tilePieces({ areaM2: 20, openingsM2: 2, tileLengthCm: 60, tileWidthCm: 30 })).toBe(100));
  it("openings bigger than wall → 0", () => expect(tilePieces({ areaM2: 1, openingsM2: 5, tileLengthCm: 30, tileWidthCm: 30 })).toBe(0));
  it("floor tiles unchanged without openings", () => expect(tilePieces({ areaM2: 60, tileLengthCm: 60, tileWidthCm: 60 })).toBe(167));
});

describe("takeoff for every work item type", () => {
  it("each type computes from its form's pre-filled values plus sample dimensions", () => {
    for (const t of WORK_ITEM_TYPES) {
      const params: Record<string, string> = {};
      for (const f of WORK_ITEM_META[t].fields) {
        if (f.defaultValue !== undefined) params[f.key] = f.defaultValue;
        else if (f.kind === "choice") params[f.key] = String(f.options![0]);
        else if (!f.optional) params[f.key] = "3";
      }
      const r = takeoff(t, params, D);
      expect(r.lines.length, t).toBeGreaterThan(0);
      for (const l of r.lines) expect(Number.isSafeInteger(l.quantityMilli), `${t}/${l.role}`).toBe(true);
    }
  });
  it("roofing picks the sheet material by length", () => {
    const r = takeoff("roofing", { planAreaM2: 100, pitchDeg: 0, sheetLengthM: 3.05 }, D);
    expect(r.lines[0]).toMatchObject({ quantityMilli: 47_000, defaultMaterialCode: "roof-sheet-3.05m" });
  });
  it("plastering lines use cement and sand", () => {
    const r = takeoff("plastering", { areaM2: 100, thicknessMm: 16 }, D);
    expect(r.lines.map((l) => [l.defaultMaterialCode, l.quantityMilli])).toEqual([
      ["cement-40kg", 19_200],
      ["sand", 1_600],
    ]);
  });
});
