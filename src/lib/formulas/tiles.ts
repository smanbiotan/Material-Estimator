import { requireNonNegative, requirePositive, safeCeil } from "./common.ts";

export interface TileInput {
  areaM2: number;
  tileLengthCm: number;
  tileWidthCm: number;
}

/**
 * Floor tiles.
 *   tile area (m²) = (length cm × width cm) ÷ 10,000
 *   pieces         = ceil(floor area ÷ tile area)
 * Wastage (default 10%) is applied later by the adjustment engine, not here.
 */
export function tilePieces(input: TileInput & { openingsM2?: number }): number {
  // Wall tiles pass openingsM2 (doors/windows); floors leave it out.
  const area = Math.max(0, requireNonNegative("area", input.areaM2) - requireNonNegative("openings", input.openingsM2 ?? 0));
  const tileArea =
    (requirePositive("tile length", input.tileLengthCm) * requirePositive("tile width", input.tileWidthCm)) / 10_000;
  return safeCeil(area / tileArea);
}
