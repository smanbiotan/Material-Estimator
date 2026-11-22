// Shared helpers for the takeoff formulas. Pure functions only.

/** Throw if a dimension is negative or not a number. Zero is allowed (gives zero quantities). */
export function requireNonNegative(name: string, value: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a number ≥ 0`);
  }
  return value;
}

export function requirePositive(name: string, value: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a number > 0`);
  }
  return value;
}

/**
 * Ceiling that ignores binary float noise: 2.0000000000000004 → 2, 2.001 → 3.
 * Tolerance 1e-9 is far below any real construction quantity.
 */
export function safeCeil(x: number): number {
  return Math.ceil(x - 1e-9) + 0; // "+ 0" turns -0 into 0
}

/** Floor with the same float-noise tolerance: 2.9999999999999996 → 3. */
export function safeFloor(x: number): number {
  return Math.floor(x + 1e-9);
}
