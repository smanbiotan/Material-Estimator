import { describe, expect, it } from "vitest";
import { defaultsMap } from "../defaults.ts";
import {
  beamVolumeM3,
  chbTakeoff,
  columnVolumeM3,
  concreteMaterials,
  footingVolumeM3,
  paintLiters,
  rebarTakeoff,
  rebarUnitWeightKgPerM,
  safeCeil,
  safeFloor,
  slabVolumeM3,
  takeoff,
  tilePieces,
} from "./index.ts";

const D = defaultsMap();

describe("safeCeil / safeFloor", () => {
  it("ignores float noise", () => {
    expect(safeCeil(2.0000000000000004)).toBe(2);
    expect(safeFloor(2.9999999999999996)).toBe(3);
  });
  it("still rounds real fractions", () => {
    expect(safeCeil(2.001)).toBe(3);
    expect(safeFloor(2.999)).toBe(2);
  });
  it("handles zero", () => {
    expect(safeCeil(0)).toBe(0);
    expect(safeFloor(0)).toBe(0);
  });
});

describe("slabVolumeM3", () => {
  it("typical slab 8 × 8 × 0.125", () => expect(slabVolumeM3({ lengthM: 8, widthM: 8, thicknessM: 0.125 })).toBe(8));
  it("zero thickness gives zero", () => expect(slabVolumeM3({ lengthM: 8, widthM: 8, thicknessM: 0 })).toBe(0));
  it("very small slab", () =>
    expect(slabVolumeM3({ lengthM: 0.01, widthM: 0.01, thicknessM: 0.01 })).toBeCloseTo(0.000001, 12));
  it("rejects negative dimensions", () =>
    expect(() => slabVolumeM3({ lengthM: -1, widthM: 1, thicknessM: 1 })).toThrow());
});

describe("footingVolumeM3", () => {
  it("9 footings 1.2 × 1.2 × 0.3", () =>
    expect(footingVolumeM3({ lengthM: 1.2, widthM: 1.2, thicknessM: 0.3, count: 9 })).toBeCloseTo(3.888, 9));
  it("count 0 gives zero", () =>
    expect(footingVolumeM3({ lengthM: 1.2, widthM: 1.2, thicknessM: 0.3, count: 0 })).toBe(0));
  it("count defaults to 1", () =>
    expect(footingVolumeM3({ lengthM: 1, widthM: 1, thicknessM: 0.5 })).toBe(0.5));
});

describe("beamVolumeM3", () => {
  it("12 beams 4 × 0.25 × 0.4", () =>
    expect(beamVolumeM3({ lengthM: 4, widthM: 0.25, depthM: 0.4, count: 12 })).toBeCloseTo(4.8, 9));
  it("zero length gives zero", () => expect(beamVolumeM3({ lengthM: 0, widthM: 0.25, depthM: 0.4 })).toBe(0));
  it("rejects negative count", () =>
    expect(() => beamVolumeM3({ lengthM: 1, widthM: 1, depthM: 1, count: -1 })).toThrow());
});

describe("columnVolumeM3", () => {
  it("9 columns 0.3 × 0.3 × 6", () =>
    expect(columnVolumeM3({ widthM: 0.3, depthM: 0.3, heightM: 6, count: 9 })).toBeCloseTo(4.86, 9));
  it("zero height gives zero", () => expect(columnVolumeM3({ widthM: 0.3, depthM: 0.3, heightM: 0 })).toBe(0));
  it("single column 0.4 × 0.4 × 3", () =>
    expect(columnVolumeM3({ widthM: 0.4, depthM: 0.4, heightM: 3 })).toBeCloseTo(0.48, 9));
});

describe("concreteMaterials", () => {
  it("Class A, 8 m³ → 72 bags, 4 m³ sand, 8 m³ gravel", () => {
    expect(concreteMaterials(8, "A", D)).toEqual({ cementBags: 72, sandM3: 4, gravelM3: 8 });
  });
  it("each class uses its own cement factor", () => {
    expect(concreteMaterials(1, "AA", D).cementBags).toBe(12);
    expect(concreteMaterials(1, "B", D).cementBags).toBe(7.5);
    expect(concreteMaterials(1, "C", D).cementBags).toBe(6);
  });
  it("zero volume gives zero materials", () => {
    expect(concreteMaterials(0, "A", D)).toEqual({ cementBags: 0, sandM3: 0, gravelM3: 0 });
  });
  it("throws when a mix default is missing", () => {
    expect(() => concreteMaterials(1, "A", {})).toThrow(/Missing formula default/);
  });
});

describe("rebarUnitWeightKgPerM (d² / 162)", () => {
  it("16 mm", () => expect(rebarUnitWeightKgPerM(16, D)).toBeCloseTo(1.5802, 4));
  it("10 mm", () => expect(rebarUnitWeightKgPerM(10, D)).toBeCloseTo(0.6173, 4));
  it("0 mm", () => expect(rebarUnitWeightKgPerM(0, D)).toBe(0));
});

describe("rebarTakeoff", () => {
  it("12 mm, 420 m, 6 m bars → 70 pcs, 373.33 kg", () => {
    const r = rebarTakeoff({ diameterMm: 12, totalLengthM: 420, barLengthM: 6 }, D);
    expect(r.pieces).toBe(70);
    expect(r.kg).toBeCloseTo(373.333, 3);
  });
  it("zero length → zero pieces and kg", () => {
    expect(rebarTakeoff({ diameterMm: 12, totalLengthM: 0, barLengthM: 6 }, D)).toMatchObject({ pieces: 0, kg: 0 });
  });
  it("rounds up partial bars but not float noise", () => {
    expect(rebarTakeoff({ diameterMm: 10, totalLengthM: 0.1 * 3 * 40, barLengthM: 6 }, D).pieces).toBe(2);
    expect(rebarTakeoff({ diameterMm: 10, totalLengthM: 12.01, barLengthM: 6 }, D).pieces).toBe(3);
    expect(rebarTakeoff({ diameterMm: 10, totalLengthM: 7.5, barLengthM: 7.5 }, D).pieces).toBe(1);
  });
  it("rejects zero bar length", () => {
    expect(() => rebarTakeoff({ diameterMm: 10, totalLengthM: 6, barLengthM: 0 }, D)).toThrow();
  });
});

describe("chbTakeoff", () => {
  it("32 m × 3 m wall minus 8 m² openings", () => {
    const r = chbTakeoff({ lengthM: 32, heightM: 3, openingsM2: 8, rebarDiameterMm: 10, barLengthM: 6 }, D);
    expect(r.netAreaM2).toBe(88);
    expect(r.blocks).toBe(1100);
    expect(r.mortarCementBags).toBeCloseTo(45.936, 6);
    expect(r.mortarSandM3).toBeCloseTo(3.828, 6);
    expect(r.verticalBars).toBe(41); // floor(32/0.8)+1
    expect(r.horizontalLayers).toBe(5); // floor(15 courses / 3)
    expect(r.rebarLengthM).toBeCloseTo(283, 9); // 41×3 + 5×32
    expect(r.rebarPieces).toBe(48); // ceil(283/6)
  });
  it("zero-length wall gives zero everything", () => {
    const r = chbTakeoff({ lengthM: 0, heightM: 3, rebarDiameterMm: 10, barLengthM: 6 }, D);
    expect(r).toMatchObject({ netAreaM2: 0, blocks: 0, verticalBars: 0, horizontalLayers: 0, rebarPieces: 0 });
  });
  it("openings larger than the wall clamp area to 0", () => {
    const r = chbTakeoff({ lengthM: 2, heightM: 2, openingsM2: 10, rebarDiameterMm: 10, barLengthM: 6 }, D);
    expect(r.netAreaM2).toBe(0);
    expect(r.blocks).toBe(0);
  });
  it("short wall below 3 courses has no horizontal bars", () => {
    const r = chbTakeoff({ lengthM: 1, heightM: 0.59, rebarDiameterMm: 10, barLengthM: 6 }, D);
    expect(r.horizontalLayers).toBe(0);
    expect(r.verticalBars).toBe(2);
  });
});

describe("tilePieces", () => {
  it("60 m² with 60×60 tiles → 167 pcs", () =>
    expect(tilePieces({ areaM2: 60, tileLengthCm: 60, tileWidthCm: 60 })).toBe(167));
  it("exact multiple is not over-rounded (0.72 m² → 2 pcs)", () =>
    expect(tilePieces({ areaM2: 0.72, tileLengthCm: 60, tileWidthCm: 60 })).toBe(2));
  it("zero area → 0 pcs", () => expect(tilePieces({ areaM2: 0, tileLengthCm: 30, tileWidthCm: 30 })).toBe(0));
  it("rejects zero tile size", () =>
    expect(() => tilePieces({ areaM2: 10, tileLengthCm: 0, tileWidthCm: 30 })).toThrow());
});

describe("paintLiters", () => {
  it("180 m², 2 coats, 9 m²/L → 40 L", () =>
    expect(paintLiters({ areaM2: 180, coats: 2 }, D)).toEqual({ perCoatL: 20, totalL: 40 }));
  it("zero coats → 0 L", () => expect(paintLiters({ areaM2: 180, coats: 0 }, D).totalL).toBe(0));
  it("uses a per-item coverage override", () =>
    expect(paintLiters({ areaM2: 180, coats: 2, coverageM2PerL: 10 }, D).totalL).toBe(36));
  it("rejects zero coverage", () =>
    expect(() => paintLiters({ areaM2: 10, coats: 1, coverageM2PerL: 0 }, D)).toThrow());
});

describe("takeoff (work item → material lines)", () => {
  it("concrete slab produces cement, sand, gravel lines in milli-units", () => {
    const r = takeoff("concrete-slab", { lengthM: 8, widthM: 8, thicknessM: 0.125, count: 1, concreteClass: "A" }, D);
    expect(r.lines.map((l) => [l.role, l.quantityMilli])).toEqual([
      ["cement", 72000],
      ["sand", 4000],
      ["gravel", 8000],
    ]);
  });
  it("rebar picks the matching material code", () => {
    const r = takeoff("rebar", { diameterMm: 12, totalLengthM: 420, barLengthM: 6 }, D);
    expect(r.lines[0]).toMatchObject({ role: "bars", quantityMilli: 70000, defaultMaterialCode: "rebar-12mm-6m" });
  });
  it("CHB wall produces 4 lines", () => {
    const r = takeoff("chb-wall", { lengthM: 32, heightM: 3, openingsM2: 8, rebarDiameterMm: 10, barLengthM: 6 }, D);
    expect(r.lines.map((l) => l.role)).toEqual(["blocks", "mortar-cement", "mortar-sand", "wall-rebar"]);
    expect(r.lines[1].quantityMilli).toBe(45936);
  });
  it("paint with blank coverage uses the default", () => {
    const r = takeoff("paint", { areaM2: 180, coats: 2, coverageM2PerL: "" }, D);
    expect(r.lines[0].quantityMilli).toBe(40000);
  });
  it("reports missing inputs and bad concrete class", () => {
    expect(() => takeoff("floor-tile", { areaM2: 10 }, D)).toThrow(/Missing value/);
    expect(() => takeoff("concrete-beam", { lengthM: 1, widthM: 1, depthM: 1, concreteClass: "Z" }, D)).toThrow(/class/);
  });
});
