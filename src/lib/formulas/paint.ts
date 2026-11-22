import { getDefault, type Defaults } from "../defaults.ts";
import { requireNonNegative } from "./common.ts";

export interface PaintInput {
  areaM2: number;
  coats: number;
  coverageM2PerL?: number; // optional per-item override of the default coverage
}

/**
 * Paint.
 *   liters per coat = area ÷ coverage        (default coverage 9 m²/L)
 *   total liters    = liters per coat × number of coats
 */
export function paintLiters(input: PaintInput, d: Defaults): { perCoatL: number; totalL: number } {
  const area = requireNonNegative("area", input.areaM2);
  const coats = requireNonNegative("coats", input.coats);
  const coverage = input.coverageM2PerL ?? getDefault(d, "paint.coverageM2PerL");
  if (!(coverage > 0)) throw new Error("coverage must be a number > 0");
  const perCoatL = area / coverage;
  return { perCoatL, totalL: perCoatL * coats };
}
