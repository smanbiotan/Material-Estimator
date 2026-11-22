import { getDefault, type Defaults } from "../defaults.ts";
import { requireNonNegative } from "./common.ts";

export interface MortarMaterials {
  volumeM3: number;
  cementBags: number;
  sandM3: number;
}

/**
 * Class B mortar materials from a mortar volume:
 *   cement (bags) = V × 12      sand (m³) = V × 1.0      (editable defaults mortar.B.*)
 */
export function mortarMaterials(volumeM3: number, d: Defaults): MortarMaterials {
  requireNonNegative("volume", volumeM3);
  return {
    volumeM3,
    cementBags: volumeM3 * getDefault(d, "mortar.B.cementBags"),
    sandM3: volumeM3 * getDefault(d, "mortar.B.sandM3"),
  };
}

export interface PlasterInput {
  areaM2: number; // wall face area to plaster (count both faces if both are plastered)
  thicknessMm: number;
  openingsM2?: number;
}

/**
 * Cement plaster.
 *   net area (m²) = area − openings   (never below 0)
 *   volume (m³)   = net area × thickness (mm) ÷ 1000
 *   cement, sand  = Class B mortar factors × volume
 */
export function plasterTakeoff(input: PlasterInput, d: Defaults): MortarMaterials & { netAreaM2: number } {
  const area = requireNonNegative("area", input.areaM2);
  const thickness = requireNonNegative("thickness", input.thicknessMm);
  const openings = requireNonNegative("openings", input.openingsM2 ?? 0);
  const netAreaM2 = Math.max(0, area - openings);
  return { netAreaM2, ...mortarMaterials((netAreaM2 * thickness) / 1000, d) };
}

export interface ScreedInput {
  areaM2: number;
  thicknessMm: number;
}

/**
 * Floor screed / topping.
 *   volume (m³) = area × thickness (mm) ÷ 1000
 *   cement, sand = Class B mortar factors × volume
 */
export function screedTakeoff(input: ScreedInput, d: Defaults): MortarMaterials {
  const area = requireNonNegative("area", input.areaM2);
  const thickness = requireNonNegative("thickness", input.thicknessMm);
  return mortarMaterials((area * thickness) / 1000, d);
}
