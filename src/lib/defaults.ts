// Default formula constants. These are PROPOSED values, to be confirmed by the adviser.
// They are seeded into the FormulaDefault table and are editable in Settings;
// the formulas read them from there (never hardcoded in the UI).

export interface FormulaDefaultRow {
  key: string;
  value: number;
  unit: string;
  description: string;
}

export const CONCRETE_CLASSES = ["AA", "A", "B", "C"] as const;
export type ConcreteClass = (typeof CONCRETE_CLASSES)[number];

export const FORMULA_DEFAULTS: FormulaDefaultRow[] = [
  // Concrete per m³ (40 kg cement bags)
  { key: "concrete.AA.cementBags", value: 12.0, unit: "bags/m³", description: "Class AA – cement per m³ of concrete" },
  { key: "concrete.AA.sandM3", value: 0.5, unit: "m³/m³", description: "Class AA – sand per m³ of concrete" },
  { key: "concrete.AA.gravelM3", value: 1.0, unit: "m³/m³", description: "Class AA – gravel per m³ of concrete" },
  { key: "concrete.A.cementBags", value: 9.0, unit: "bags/m³", description: "Class A – cement per m³ of concrete" },
  { key: "concrete.A.sandM3", value: 0.5, unit: "m³/m³", description: "Class A – sand per m³ of concrete" },
  { key: "concrete.A.gravelM3", value: 1.0, unit: "m³/m³", description: "Class A – gravel per m³ of concrete" },
  { key: "concrete.B.cementBags", value: 7.5, unit: "bags/m³", description: "Class B – cement per m³ of concrete" },
  { key: "concrete.B.sandM3", value: 0.5, unit: "m³/m³", description: "Class B – sand per m³ of concrete" },
  { key: "concrete.B.gravelM3", value: 1.0, unit: "m³/m³", description: "Class B – gravel per m³ of concrete" },
  { key: "concrete.C.cementBags", value: 6.0, unit: "bags/m³", description: "Class C – cement per m³ of concrete" },
  { key: "concrete.C.sandM3", value: 0.5, unit: "m³/m³", description: "Class C – sand per m³ of concrete" },
  { key: "concrete.C.gravelM3", value: 1.0, unit: "m³/m³", description: "Class C – gravel per m³ of concrete" },
  // Rebar
  { key: "rebar.weightDivisor", value: 162, unit: "mm²·m/kg", description: "Rebar unit weight (kg/m) = d² ÷ this value" },
  // CHB (4\")
  { key: "chb.blocksPerM2", value: 12.5, unit: "pcs/m²", description: "CHB blocks per m² of wall" },
  { key: "chb.mortarCementBagsPerM2", value: 0.522, unit: "bags/m²", description: "4\" CHB mortar – cement per m² of wall" },
  { key: "chb.mortarSandM3PerM2", value: 0.0435, unit: "m³/m²", description: "4\" CHB mortar – sand per m² of wall" },
  { key: "chb.verticalBarSpacingM", value: 0.8, unit: "m", description: "CHB vertical bar spacing" },
  { key: "chb.horizontalBarEveryCourses", value: 3, unit: "courses", description: "CHB horizontal bar every N courses" },
  // Paint
  { key: "paint.coverageM2PerL", value: 9, unit: "m²/L", description: "Paint coverage per liter per coat" },
  // Mortar for plastering and floor screed (Class B), per m³ of mortar
  { key: "mortar.B.cementBags", value: 12, unit: "bags/m³", description: "Class B mortar – cement per m³ (plaster, screed)" },
  { key: "mortar.B.sandM3", value: 1.0, unit: "m³/m³", description: "Class B mortar – sand per m³ (plaster, screed)" },
  // Roofing
  { key: "roof.effectiveWidthM", value: 0.7, unit: "m", description: "Corrugated sheet effective cover width" },
];

/** Commercial rebar lengths in metres (listed default). */
export const COMMERCIAL_REBAR_LENGTHS_M = [6.0, 7.5, 9.0, 12.0] as const;

/** Roofing sheet lengths in metres (8, 10 and 12 ft). */
export const ROOF_SHEET_LENGTHS_M = [2.44, 3.05, 3.66] as const;

/** Default wastage per material category, in basis points (listed defaults). */
export const DEFAULT_WASTAGE_BP: Record<string, number> = {
  concrete: 500,
  rebar: 500,
  masonry: 500,
  tiles: 1000,
  paint: 1000,
  // Not in the original list — assumed 5%, editable per material on the price list.
  roofing: 500,
  ceiling: 500,
  other: 500,
};

export type Defaults = Record<string, number>;

/** Built-in defaults overlaid with saved rows (saved values win). New keys work before they are saved. */
export function defaultsMap(rows: { key: string; value: number }[] = FORMULA_DEFAULTS): Defaults {
  const map: Defaults = {};
  for (const r of FORMULA_DEFAULTS) map[r.key] = r.value;
  for (const r of rows) map[r.key] = r.value;
  return map;
}

/** Read a constant; throws if it is missing so a bad config never silently becomes 0. */
export function getDefault(d: Defaults, key: string): number {
  const v = d[key];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`Missing formula default: ${key}`);
  }
  return v;
}
