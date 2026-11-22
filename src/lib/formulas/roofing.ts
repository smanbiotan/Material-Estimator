import { getDefault, type Defaults } from "../defaults.ts";
import { requireNonNegative, requirePositive, safeCeil } from "./common.ts";

export interface RoofInput {
  planAreaM2: number; // horizontal (plan) area of the roof, incl. eaves overhang
  pitchDeg: number; // roof slope in degrees (0 = flat)
  sheetLengthM: number; // 2.44 / 3.05 / 3.66
}

export interface RoofResult {
  slopeFactor: number;
  roofAreaM2: number;
  sheetCoverM2: number;
  sheets: number;
}

/**
 * Corrugated roofing sheets.
 *   slope factor   = 1 ÷ cos(pitch)
 *   roof area (m²) = plan area × slope factor
 *   sheet cover    = effective cover width (0.70 m) × sheet length
 *   sheets         = ceil(roof area ÷ sheet cover)
 * Assumption: end laps between sheets along the slope are not deducted from the sheet length.
 */
export function roofTakeoff(input: RoofInput, d: Defaults): RoofResult {
  const plan = requireNonNegative("plan area", input.planAreaM2);
  const pitch = requireNonNegative("pitch", input.pitchDeg);
  if (pitch >= 80) throw new Error("pitch must be below 80°");
  const length = requirePositive("sheet length", input.sheetLengthM);
  const slopeFactor = 1 / Math.cos((pitch * Math.PI) / 180);
  const roofAreaM2 = plan * slopeFactor;
  const sheetCoverM2 = getDefault(d, "roof.effectiveWidthM") * length;
  return { slopeFactor, roofAreaM2, sheetCoverM2, sheets: safeCeil(roofAreaM2 / sheetCoverM2) };
}
