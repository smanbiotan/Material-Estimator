// Price-list helpers (pure).

export interface PriceRow {
  id: number;
  unitPriceCentavos: number;
  effectiveDate: Date | string;
}

/**
 * Latest effective price: the row with the greatest effectiveDate that is on or before `asOf`.
 * Ties on the same date go to the most recently added row (highest id). Future-dated rows are ignored.
 */
export function latestEffectivePrice<T extends PriceRow>(rows: T[], asOf: Date = new Date()): T | null {
  const cutoff = asOf.getTime();
  let best: T | null = null;
  for (const r of rows) {
    const t = new Date(r.effectiveDate).getTime();
    if (t > cutoff) continue;
    if (!best) {
      best = r;
      continue;
    }
    const bt = new Date(best.effectiveDate).getTime();
    if (t > bt || (t === bt && r.id > best.id)) best = r;
  }
  return best;
}

/** "2026-11-22" for <input type="date"> and display. */
export function toDateInput(d: Date | string): string {
  return new Date(d).toISOString().slice(0, 10);
}
