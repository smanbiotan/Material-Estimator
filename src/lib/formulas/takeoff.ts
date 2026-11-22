// Converts a work item (type + dimension params) into material lines.
// Pure: no React, no Prisma. Used by the server (when saving) and the client (live preview).

import { COMMERCIAL_REBAR_LENGTHS_M, CONCRETE_CLASSES, ROOF_SHEET_LENGTHS_M, type ConcreteClass, type Defaults } from "../defaults.ts";
import { toMilli } from "../money.ts";
import { beamVolumeM3, columnVolumeM3, concreteMaterials, slabVolumeM3, stairVolumeM3, wallVolumeM3 } from "./concrete.ts";
import { rebarTakeoff } from "./rebar.ts";
import { chbTakeoff } from "./chb.ts";
import { tilePieces } from "./tiles.ts";
import { paintLiters } from "./paint.ts";
import { plasterTakeoff, screedTakeoff } from "./mortar.ts";
import { roofTakeoff } from "./roofing.ts";
import { boardPieces, fillVolumeM3 } from "./boards.ts";

export const WORK_ITEM_TYPES = [
  "concrete-slab",
  "concrete-beam",
  "concrete-column",
  "concrete-footing",
  "concrete-wall",
  "concrete-stairs",
  "rebar",
  "chb-wall",
  "plastering",
  "roofing",
  "ceiling-board",
  "floor-tile",
  "wall-tile",
  "floor-screed",
  "gravel-fill",
  "paint",
] as const;
export type WorkItemType = (typeof WORK_ITEM_TYPES)[number];

export interface ParamField {
  key: string;
  label: string;
  unit?: string;
  /** number = free input; concreteClass / choice = dropdown */
  kind: "number" | "concreteClass" | "choice";
  options?: readonly number[];
  min?: number;
  step?: number;
  optional?: boolean;
  /** pre-filled value in the form (a form convenience, not a formula default) */
  defaultValue?: string;
}

interface TypeMeta {
  label: string;
  category: string; // default work category for the report
  blurb: string; // one short line for cards
  fields: ParamField[];
}

const CLASS_FIELD: ParamField = { key: "concreteClass", label: "Concrete class", kind: "concreteClass", defaultValue: "A" };
const COUNT_FIELD: ParamField = { key: "count", label: "Count", unit: "pcs", kind: "number", min: 0, step: 1, defaultValue: "1" };
const BAR_LENGTH: ParamField = { key: "barLengthM", label: "Bar length", unit: "m", kind: "choice", options: COMMERCIAL_REBAR_LENGTHS_M, defaultValue: "6" };
const m = (key: string, label: string, step = 0.01, extra: Partial<ParamField> = {}): ParamField => ({ key, label, unit: "m", kind: "number", min: 0, step, ...extra });
const m2 = (key: string, label: string, extra: Partial<ParamField> = {}): ParamField => ({ key, label, unit: "m²", kind: "number", min: 0, step: 0.01, ...extra });

export const WORK_ITEM_META: Record<WorkItemType, TypeMeta> = {
  "concrete-slab": {
    label: "Concrete Slab",
    category: "Concrete Works",
    blurb: "Cement, sand and gravel",
    fields: [m("lengthM", "Length"), m("widthM", "Width"), m("thicknessM", "Thickness", 0.005), COUNT_FIELD, CLASS_FIELD],
  },
  "concrete-beam": {
    label: "Concrete Beam",
    category: "Concrete Works",
    blurb: "Volume and mix by class",
    fields: [m("lengthM", "Length"), m("widthM", "Width"), m("depthM", "Depth"), COUNT_FIELD, CLASS_FIELD],
  },
  "concrete-column": {
    label: "Concrete Column",
    category: "Concrete Works",
    blurb: "Volume and mix by class",
    fields: [m("widthM", "Width"), m("depthM", "Depth"), m("heightM", "Height"), COUNT_FIELD, CLASS_FIELD],
  },
  "concrete-footing": {
    label: "Concrete Footing",
    category: "Concrete Works",
    blurb: "Pads and isolated footings",
    fields: [m("lengthM", "Length"), m("widthM", "Width"), m("thicknessM", "Thickness"), COUNT_FIELD, CLASS_FIELD],
  },
  "concrete-wall": {
    label: "Concrete Wall",
    category: "Concrete Works",
    blurb: "Shear and retaining walls",
    fields: [m("lengthM", "Length"), m("heightM", "Height"), m("thicknessM", "Thickness"), COUNT_FIELD, CLASS_FIELD],
  },
  "concrete-stairs": {
    label: "Concrete Stairs",
    category: "Concrete Works",
    blurb: "Steps plus waist slab",
    fields: [
      m("widthM", "Stair width"),
      { key: "steps", label: "Number of risers", kind: "number", min: 0, step: 1 },
      m("riserM", "Riser height", 0.005, { defaultValue: "0.175" }),
      m("treadM", "Tread depth", 0.005, { defaultValue: "0.25" }),
      m("waistM", "Waist thickness", 0.005, { defaultValue: "0.15" }),
      CLASS_FIELD,
    ],
  },
  rebar: {
    label: "Rebar",
    category: "Rebar Works",
    blurb: "Kilos and bars to buy",
    fields: [
      { key: "diameterMm", label: "Diameter", unit: "mm", kind: "number", min: 0, step: 1, defaultValue: "12" },
      m("totalLengthM", "Total length (incl. laps)", 0.1),
      BAR_LENGTH,
    ],
  },
  "chb-wall": {
    label: "CHB Wall",
    category: "Masonry Works",
    blurb: "Blocks, mortar and rebar",
    fields: [
      m("lengthM", "Wall length"),
      m("heightM", "Wall height"),
      m2("openingsM2", "Openings", { optional: true }),
      { key: "rebarDiameterMm", label: "Rebar diameter", unit: "mm", kind: "number", min: 0, step: 1, defaultValue: "10" },
      BAR_LENGTH,
    ],
  },
  plastering: {
    label: "Plastering",
    category: "Plastering Works",
    blurb: "Cement and sand by thickness",
    fields: [
      m2("areaM2", "Area to plaster"),
      m2("openingsM2", "Openings", { optional: true }),
      { key: "thicknessMm", label: "Thickness", unit: "mm", kind: "number", min: 0, step: 1, defaultValue: "16" },
    ],
  },
  roofing: {
    label: "Roofing Sheets",
    category: "Roofing Works",
    blurb: "Corrugated sheets by pitch",
    fields: [
      m2("planAreaM2", "Roof plan area"),
      { key: "pitchDeg", label: "Roof pitch", unit: "°", kind: "number", min: 0, step: 0.5, defaultValue: "20" },
      { key: "sheetLengthM", label: "Sheet length", unit: "m", kind: "choice", options: ROOF_SHEET_LENGTHS_M, defaultValue: "3.05" },
    ],
  },
  "ceiling-board": {
    label: "Ceiling Boards",
    category: "Ceiling Works",
    blurb: "Gypsum or fiber cement boards",
    fields: [
      m2("areaM2", "Ceiling area"),
      m("boardLengthM", "Board length", 0.01, { defaultValue: "2.44" }),
      m("boardWidthM", "Board width", 0.01, { defaultValue: "1.22" }),
    ],
  },
  "floor-tile": {
    label: "Floor Tiles",
    category: "Tile Works",
    blurb: "Pieces by tile size",
    fields: [
      m2("areaM2", "Floor area"),
      { key: "tileLengthCm", label: "Tile length", unit: "cm", kind: "number", min: 0, step: 1, defaultValue: "60" },
      { key: "tileWidthCm", label: "Tile width", unit: "cm", kind: "number", min: 0, step: 1, defaultValue: "60" },
    ],
  },
  "wall-tile": {
    label: "Wall Tiles",
    category: "Tile Works",
    blurb: "Pieces minus openings",
    fields: [
      m2("areaM2", "Wall area"),
      m2("openingsM2", "Openings", { optional: true }),
      { key: "tileLengthCm", label: "Tile length", unit: "cm", kind: "number", min: 0, step: 1, defaultValue: "60" },
      { key: "tileWidthCm", label: "Tile width", unit: "cm", kind: "number", min: 0, step: 1, defaultValue: "30" },
    ],
  },
  "floor-screed": {
    label: "Floor Screed",
    category: "Floor Finishing",
    blurb: "Topping cement and sand",
    fields: [m2("areaM2", "Floor area"), { key: "thicknessMm", label: "Thickness", unit: "mm", kind: "number", min: 0, step: 1, defaultValue: "25" }],
  },
  "gravel-fill": {
    label: "Gravel Fill",
    category: "Site Works",
    blurb: "Bedding and fill volume",
    fields: [m2("areaM2", "Area"), m("thicknessM", "Thickness", 0.01, { defaultValue: "0.10" })],
  },
  paint: {
    label: "Paint",
    category: "Painting Works",
    blurb: "Liters per coat",
    fields: [
      m2("areaM2", "Area to paint"),
      { key: "coats", label: "Coats", kind: "number", min: 0, step: 1, defaultValue: "2" },
      { key: "coverageM2PerL", label: "Coverage (blank = default)", unit: "m²/L", kind: "number", min: 0, step: 0.1, optional: true },
    ],
  },
};

export function isWorkItemType(t: string): t is WorkItemType {
  return (WORK_ITEM_TYPES as readonly string[]).includes(t);
}

export interface TakeoffLine {
  role: string; // stable key per work item type, e.g. "cement"
  description: string;
  unit: string;
  quantityMilli: number;
  /** material code to auto-select when the line is first created */
  defaultMaterialCode: string;
  materialCategory: string;
}

export interface TakeoffResult {
  lines: TakeoffLine[];
  /** informational values shown with the work item (volume, kg, net area ...) */
  info: { label: string; value: number; unit: string }[];
}

export type Params = Record<string, unknown>;

function num(p: Params, key: string, fallback?: number): number {
  const v = p[key];
  if (v === undefined || v === null || v === "") {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing value: ${key}`);
  }
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) throw new Error(`Invalid number for ${key}`);
  return n;
}

function concreteClass(p: Params): ConcreteClass {
  const c = String(p.concreteClass ?? "");
  if (!(CONCRETE_CLASSES as readonly string[]).includes(c)) throw new Error("Select a concrete class");
  return c as ConcreteClass;
}

/** Material code convention for rebar, e.g. (12, 6.0) → "rebar-12mm-6m", (10, 7.5) → "rebar-10mm-7.5m" */
export function rebarMaterialCode(diameterMm: number, barLengthM: number): string {
  return `rebar-${diameterMm}mm-${barLengthM}m`;
}

const line = (role: string, description: string, unit: string, qty: number, defaultMaterialCode: string, materialCategory: string): TakeoffLine => ({
  role,
  description,
  unit,
  quantityMilli: toMilli(qty),
  defaultMaterialCode,
  materialCategory,
});

function concreteLines(volume: number, cls: ConcreteClass, d: Defaults): TakeoffResult {
  const mat = concreteMaterials(volume, cls, d);
  return {
    info: [{ label: `Concrete volume (Class ${cls})`, value: volume, unit: "m³" }],
    lines: [
      line("cement", "Cement (40 kg)", "bag", mat.cementBags, "cement-40kg", "concrete"),
      line("sand", "Sand", "m³", mat.sandM3, "sand", "concrete"),
      line("gravel", "Gravel", "m³", mat.gravelM3, "gravel-3/4", "concrete"),
    ],
  };
}

export function takeoff(type: WorkItemType, p: Params, d: Defaults): TakeoffResult {
  switch (type) {
    case "concrete-slab":
    case "concrete-footing":
      return concreteLines(
        slabVolumeM3({ lengthM: num(p, "lengthM"), widthM: num(p, "widthM"), thicknessM: num(p, "thicknessM"), count: num(p, "count", 1) }),
        concreteClass(p),
        d,
      );
    case "concrete-beam":
      return concreteLines(
        beamVolumeM3({ lengthM: num(p, "lengthM"), widthM: num(p, "widthM"), depthM: num(p, "depthM"), count: num(p, "count", 1) }),
        concreteClass(p),
        d,
      );
    case "concrete-column":
      return concreteLines(
        columnVolumeM3({ widthM: num(p, "widthM"), depthM: num(p, "depthM"), heightM: num(p, "heightM"), count: num(p, "count", 1) }),
        concreteClass(p),
        d,
      );
    case "concrete-wall":
      return concreteLines(
        wallVolumeM3({ lengthM: num(p, "lengthM"), heightM: num(p, "heightM"), thicknessM: num(p, "thicknessM"), count: num(p, "count", 1) }),
        concreteClass(p),
        d,
      );
    case "concrete-stairs":
      return concreteLines(
        stairVolumeM3({ widthM: num(p, "widthM"), steps: num(p, "steps"), riserM: num(p, "riserM"), treadM: num(p, "treadM"), waistM: num(p, "waistM") }),
        concreteClass(p),
        d,
      );
    case "rebar": {
      const diameterMm = num(p, "diameterMm");
      const barLengthM = num(p, "barLengthM");
      const r = rebarTakeoff({ diameterMm, totalLengthM: num(p, "totalLengthM"), barLengthM }, d);
      return {
        info: [
          { label: "Rebar weight", value: r.kg, unit: "kg" },
          { label: "Unit weight", value: r.unitWeightKgPerM, unit: "kg/m" },
        ],
        lines: [line("bars", `Rebar ${diameterMm} mm × ${barLengthM} m`, "pc", r.pieces, rebarMaterialCode(diameterMm, barLengthM), "rebar")],
      };
    }
    case "chb-wall": {
      const rebarDiameterMm = num(p, "rebarDiameterMm");
      const barLengthM = num(p, "barLengthM");
      const c = chbTakeoff(
        { lengthM: num(p, "lengthM"), heightM: num(p, "heightM"), openingsM2: num(p, "openingsM2", 0), rebarDiameterMm, barLengthM },
        d,
      );
      return {
        info: [
          { label: "Net wall area", value: c.netAreaM2, unit: "m²" },
          { label: "Wall rebar length", value: c.rebarLengthM, unit: "m" },
          { label: "Wall rebar weight", value: c.rebarKg, unit: "kg" },
        ],
        lines: [
          line("blocks", "CHB 4\"", "pc", c.blocks, "chb-4in", "masonry"),
          line("mortar-cement", "Mortar cement (40 kg)", "bag", c.mortarCementBags, "cement-40kg", "concrete"),
          line("mortar-sand", "Mortar sand", "m³", c.mortarSandM3, "sand", "concrete"),
          line("wall-rebar", `Wall rebar ${rebarDiameterMm} mm × ${barLengthM} m`, "pc", c.rebarPieces, rebarMaterialCode(rebarDiameterMm, barLengthM), "rebar"),
        ],
      };
    }
    case "plastering": {
      const r = plasterTakeoff({ areaM2: num(p, "areaM2"), thicknessMm: num(p, "thicknessMm"), openingsM2: num(p, "openingsM2", 0) }, d);
      return {
        info: [
          { label: "Net area", value: r.netAreaM2, unit: "m²" },
          { label: "Mortar volume", value: r.volumeM3, unit: "m³" },
        ],
        lines: [
          line("cement", "Plaster cement (40 kg)", "bag", r.cementBags, "cement-40kg", "concrete"),
          line("sand", "Plaster sand", "m³", r.sandM3, "sand", "concrete"),
        ],
      };
    }
    case "floor-screed": {
      const r = screedTakeoff({ areaM2: num(p, "areaM2"), thicknessMm: num(p, "thicknessMm") }, d);
      return {
        info: [{ label: "Screed volume", value: r.volumeM3, unit: "m³" }],
        lines: [
          line("cement", "Screed cement (40 kg)", "bag", r.cementBags, "cement-40kg", "concrete"),
          line("sand", "Screed sand", "m³", r.sandM3, "sand", "concrete"),
        ],
      };
    }
    case "roofing": {
      const sheetLengthM = num(p, "sheetLengthM");
      const r = roofTakeoff({ planAreaM2: num(p, "planAreaM2"), pitchDeg: num(p, "pitchDeg"), sheetLengthM }, d);
      return {
        info: [
          { label: "Roof area (sloped)", value: r.roofAreaM2, unit: "m²" },
          { label: "Slope factor", value: r.slopeFactor, unit: "×" },
        ],
        lines: [line("sheets", `Roofing sheet × ${sheetLengthM} m`, "pc", r.sheets, `roof-sheet-${sheetLengthM}m`, "roofing")],
      };
    }
    case "ceiling-board": {
      const l = num(p, "boardLengthM");
      const w = num(p, "boardWidthM");
      const pcs = boardPieces({ areaM2: num(p, "areaM2"), boardLengthM: l, boardWidthM: w });
      return {
        info: [{ label: "Ceiling area", value: num(p, "areaM2"), unit: "m²" }],
        lines: [line("boards", `Ceiling board ${w} × ${l} m`, "pc", pcs, `ceiling-board-${w}x${l}`, "ceiling")],
      };
    }
    case "floor-tile":
    case "wall-tile": {
      const l = num(p, "tileLengthCm");
      const w = num(p, "tileWidthCm");
      const openingsM2 = type === "wall-tile" ? num(p, "openingsM2", 0) : 0;
      const pcs = tilePieces({ areaM2: num(p, "areaM2"), tileLengthCm: l, tileWidthCm: w, openingsM2 });
      const what = type === "wall-tile" ? "Wall tile" : "Floor tile";
      return {
        info: [{ label: type === "wall-tile" ? "Net wall area" : "Floor area", value: Math.max(0, num(p, "areaM2") - openingsM2), unit: "m²" }],
        lines: [line("tiles", `${what} ${l} × ${w} cm`, "pc", pcs, `tile-${l}x${w}`, "tiles")],
      };
    }
    case "gravel-fill": {
      const v = fillVolumeM3({ areaM2: num(p, "areaM2"), thicknessM: num(p, "thicknessM") });
      return {
        info: [{ label: "Fill volume", value: v, unit: "m³" }],
        lines: [line("gravel", "Gravel fill", "m³", v, "gravel-fill", "concrete")],
      };
    }
    case "paint": {
      const coverage = p.coverageM2PerL === undefined || p.coverageM2PerL === null || p.coverageM2PerL === "" ? undefined : num(p, "coverageM2PerL");
      const r = paintLiters({ areaM2: num(p, "areaM2"), coats: num(p, "coats"), coverageM2PerL: coverage }, d);
      return {
        info: [{ label: "Liters per coat", value: r.perCoatL, unit: "L" }],
        lines: [line("paint", "Paint", "L", r.totalL, "paint-latex", "paint")],
      };
    }
  }
}
