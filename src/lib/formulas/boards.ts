import { requireNonNegative, requirePositive, safeCeil } from "./common.ts";

export interface BoardInput {
  areaM2: number;
  boardLengthM: number; // e.g. 2.44
  boardWidthM: number; // e.g. 1.22
}

/**
 * Ceiling boards (gypsum / fiber cement).
 *   board area (m²) = length × width
 *   boards          = ceil(ceiling area ÷ board area)
 */
export function boardPieces(input: BoardInput): number {
  const area = requireNonNegative("ceiling area", input.areaM2);
  const boardArea = requirePositive("board length", input.boardLengthM) * requirePositive("board width", input.boardWidthM);
  return safeCeil(area / boardArea);
}

export interface FillInput {
  areaM2: number;
  thicknessM: number;
}

/**
 * Gravel fill / bedding.
 *   volume (m³) = area × thickness
 */
export function fillVolumeM3(input: FillInput): number {
  return requireNonNegative("area", input.areaM2) * requireNonNegative("thickness", input.thicknessM);
}
