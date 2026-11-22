import { getDefault, type Defaults } from "../defaults.ts";
import { requireNonNegative, requirePositive, safeCeil } from "./common.ts";

/**
 * Rebar unit weight.
 *   w (kg/m) = d² ÷ 162     (d = bar diameter in mm; 162 is the editable divisor)
 * Source assumption: standard steel-density approximation (7850 kg/m³ ⇒ d²/162.2).
 */
export function rebarUnitWeightKgPerM(diameterMm: number, d: Defaults): number {
  requireNonNegative("diameter", diameterMm);
  return (diameterMm * diameterMm) / getDefault(d, "rebar.weightDivisor");
}

export interface RebarInput {
  diameterMm: number;
  totalLengthM: number;
  barLengthM: number; // commercial length: 6.0 / 7.5 / 9.0 / 12.0
}

export interface RebarResult {
  kg: number;
  pieces: number;
  unitWeightKgPerM: number;
}

/**
 * Rebar quantity.
 *   kg     = total length × d² ÷ 162
 *   pieces = ceil(total length ÷ commercial bar length)
 * Assumption: total length already includes laps/hooks/splices (entered by the estimator);
 * cut-off optimisation between members is not modelled.
 */
export function rebarTakeoff(input: RebarInput, d: Defaults): RebarResult {
  const total = requireNonNegative("total length", input.totalLengthM);
  const barLength = requirePositive("bar length", input.barLengthM);
  const unitWeight = rebarUnitWeightKgPerM(input.diameterMm, d);
  return {
    kg: total * unitWeight,
    pieces: safeCeil(total / barLength),
    unitWeightKgPerM: unitWeight,
  };
}
