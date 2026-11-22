import { getDefault, type Defaults } from "../defaults.ts";
import { requireNonNegative, requirePositive, safeCeil, safeFloor } from "./common.ts";
import { rebarUnitWeightKgPerM } from "./rebar.ts";

/**
 * Nominal CHB course height (m). Derived from the 12.5 blocks/m² default, which corresponds to a
 * 0.40 m × 0.20 m nominal block face (1 ÷ (0.40 × 0.20) = 12.5).
 */
export const CHB_COURSE_HEIGHT_M = 0.2;

export interface ChbInput {
  lengthM: number;
  heightM: number;
  openingsM2?: number; // doors/windows to deduct
  rebarDiameterMm: number;
  barLengthM: number; // commercial length for the wall reinforcement
}

export interface ChbResult {
  netAreaM2: number;
  blocks: number;
  mortarCementBags: number;
  mortarSandM3: number;
  verticalBars: number;
  horizontalLayers: number;
  rebarLengthM: number;
  rebarKg: number;
  rebarPieces: number;
}

/**
 * CHB wall (4").
 *   net area (m²)   = length × height − openings   (never below 0)
 *   blocks          = net area × 12.5
 *   mortar cement   = net area × 0.522 bags
 *   mortar sand     = net area × 0.0435 m³
 *   vertical bars   = floor(length ÷ 0.80) + 1, each running the full wall height
 *   courses         = floor(height ÷ 0.20)
 *   horizontal rows = floor(courses ÷ 3), each running the full wall length
 *   rebar length    = vertical bars × height + horizontal rows × length
 *   rebar pieces    = ceil(rebar length ÷ commercial bar length)
 *   rebar kg        = rebar length × d² ÷ 162
 * Assumption: rebar is not reduced for openings (conservative); no lap allowance is added.
 */
export function chbTakeoff(input: ChbInput, d: Defaults): ChbResult {
  const length = requireNonNegative("wall length", input.lengthM);
  const height = requireNonNegative("wall height", input.heightM);
  const openings = requireNonNegative("openings", input.openingsM2 ?? 0);
  const barLength = requirePositive("bar length", input.barLengthM);

  const netAreaM2 = Math.max(0, length * height - openings);
  const blocks = netAreaM2 * getDefault(d, "chb.blocksPerM2");
  const mortarCementBags = netAreaM2 * getDefault(d, "chb.mortarCementBagsPerM2");
  const mortarSandM3 = netAreaM2 * getDefault(d, "chb.mortarSandM3PerM2");

  const spacing = getDefault(d, "chb.verticalBarSpacingM");
  const everyCourses = getDefault(d, "chb.horizontalBarEveryCourses");
  const hasWall = length > 0 && height > 0;
  const verticalBars = hasWall ? safeFloor(length / spacing) + 1 : 0;
  const courses = safeFloor(height / CHB_COURSE_HEIGHT_M);
  const horizontalLayers = hasWall ? safeFloor(courses / everyCourses) : 0;
  const rebarLengthM = verticalBars * height + horizontalLayers * length;

  return {
    netAreaM2,
    blocks,
    mortarCementBags,
    mortarSandM3,
    verticalBars,
    horizontalLayers,
    rebarLengthM,
    rebarKg: rebarLengthM * rebarUnitWeightKgPerM(input.rebarDiameterMm, d),
    rebarPieces: safeCeil(rebarLengthM / barLength),
  };
}
