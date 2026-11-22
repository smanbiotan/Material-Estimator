// Adjustment engine: turns line items + project globals into base/adjusted costs and totals.
// Pure functions only (no React, no Prisma). Used identically on the server, the client and in exports.
//
// Units: money = integer centavos, percentages = integer basis points (bp, 1% = 100),
// quantities = integer milli-units (qty × 1000).
//
// Order of operations (per line):
//   adjusted_qty  = qty × (1 + wastage%)  → rounded UP to whole units if the material is countable
//   base_cost     = qty × unit_price
//   adjusted_cost = adjusted_qty × unit_price × (1 + escalation%) × (1 + markup%)
//   difference    = adjusted_cost − base_cost
// Each line amount is computed exactly with BigInt and rounded half-up ONCE to whole centavos.
// Category and project totals are integer sums of those line amounts, so they always reconcile.
// Contingency = adjusted subtotal × contingency%, rounded half-up once.

import { divCeil, divRoundHalfUp } from "./money.ts";

const BP = 10_000n; // 100% in basis points
const MILLI = 1_000n;

export interface ProjectAdjustments {
  /** null => use each material's default wastage */
  globalWastageBp: number | null;
  globalMarkupBp: number;
  globalEscalationBp: number;
  contingencyBp: number;
}

export interface LineInput {
  id: number | string;
  category: string; // work category (report grouping)
  workItemName: string;
  description: string;
  materialName: string | null;
  unit: string;
  quantityMilli: number;
  countable: boolean;
  /** price from the price list (latest effective), null if the material has no price */
  listPriceCentavos: number | null;
  priceOverrideCentavos: number | null;
  materialDefaultWastageBp: number;
  wastageBp: number | null;
  markupBp: number | null;
  escalationBp: number | null;
}

export type Source = "line" | "project" | "material";

export interface LineResult {
  id: number | string;
  category: string;
  workItemName: string;
  description: string;
  materialName: string | null;
  unit: string;
  quantityMilli: number;
  /** adjusted quantity in milli-units (rounded to 0.001 for display; whole units if countable) */
  adjustedQuantityMilli: number;
  unitPriceCentavos: number;
  priceSource: "manual" | "list" | "none";
  wastageBp: number;
  wastageSource: Source;
  markupBp: number;
  markupSource: Exclude<Source, "material">;
  escalationBp: number;
  escalationSource: Exclude<Source, "material">;
  baseCentavos: number;
  adjustedCentavos: number;
  differenceCentavos: number;
}

export interface CategoryTotal {
  category: string;
  lines: LineResult[];
  baseCentavos: number;
  adjustedCentavos: number;
  differenceCentavos: number;
}

export interface ProjectTotals {
  categories: CategoryTotal[];
  baseCentavos: number;
  adjustedCentavos: number;
  differenceCentavos: number;
  contingencyBp: number;
  contingencyCentavos: number;
  grandTotalCentavos: number;
}

function assertInt(name: string, v: number) {
  if (!Number.isSafeInteger(v)) throw new Error(`${name} must be an integer, got ${v}`);
}

/** Percent adjustments may be negative (e.g. price drop) but never −100% or lower. */
function assertBp(name: string, v: number) {
  assertInt(name, v);
  if (v <= -10_000) throw new Error(`${name} must be greater than −100%`);
}

/** Pick the effective wastage / markup / escalation with its source (line override → project → material). */
export function resolveAdjustments(line: LineInput, project: ProjectAdjustments) {
  const wastage =
    line.wastageBp !== null
      ? { bp: line.wastageBp, source: "line" as const }
      : project.globalWastageBp !== null
        ? { bp: project.globalWastageBp, source: "project" as const }
        : { bp: line.materialDefaultWastageBp, source: "material" as const };
  const markup =
    line.markupBp !== null
      ? { bp: line.markupBp, source: "line" as const }
      : { bp: project.globalMarkupBp, source: "project" as const };
  const escalation =
    line.escalationBp !== null
      ? { bp: line.escalationBp, source: "line" as const }
      : { bp: project.globalEscalationBp, source: "project" as const };
  return { wastage, markup, escalation };
}

export function resolveUnitPrice(line: Pick<LineInput, "priceOverrideCentavos" | "listPriceCentavos">) {
  if (line.priceOverrideCentavos !== null) return { centavos: line.priceOverrideCentavos, source: "manual" as const };
  if (line.listPriceCentavos !== null) return { centavos: line.listPriceCentavos, source: "list" as const };
  return { centavos: 0, source: "none" as const };
}

export function computeLine(line: LineInput, project: ProjectAdjustments): LineResult {
  assertInt("quantityMilli", line.quantityMilli);
  if (line.quantityMilli < 0) throw new Error("quantity must be ≥ 0");
  const { wastage, markup, escalation } = resolveAdjustments(line, project);
  assertBp("wastage", wastage.bp);
  assertBp("markup", markup.bp);
  assertBp("escalation", escalation.bp);
  if (wastage.bp < 0) throw new Error("wastage must be ≥ 0");
  const price = resolveUnitPrice(line);
  assertInt("unit price", price.centavos);

  const q = BigInt(line.quantityMilli);
  const p = BigInt(price.centavos);

  // Adjusted quantity, scaled by MILLI × BP (exact rational, no rounding yet).
  let adjQtyScaled = q * (BP + BigInt(wastage.bp));
  if (line.countable) {
    const wholeUnits = divCeil(adjQtyScaled, MILLI * BP);
    adjQtyScaled = wholeUnits * MILLI * BP;
  }

  const baseCentavos = divRoundHalfUp(q * p, MILLI);
  const adjustedCentavos = divRoundHalfUp(
    adjQtyScaled * p * (BP + BigInt(escalation.bp)) * (BP + BigInt(markup.bp)),
    MILLI * BP * BP * BP,
  );

  return {
    id: line.id,
    category: line.category,
    workItemName: line.workItemName,
    description: line.description,
    materialName: line.materialName,
    unit: line.unit,
    quantityMilli: line.quantityMilli,
    adjustedQuantityMilli: Number(divRoundHalfUp(adjQtyScaled, BP)),
    unitPriceCentavos: price.centavos,
    priceSource: price.source,
    wastageBp: wastage.bp,
    wastageSource: wastage.source,
    markupBp: markup.bp,
    markupSource: markup.source,
    escalationBp: escalation.bp,
    escalationSource: escalation.source,
    baseCentavos: Number(baseCentavos),
    adjustedCentavos: Number(adjustedCentavos),
    differenceCentavos: Number(adjustedCentavos - baseCentavos),
  };
}

/** Compute every line, group by work category (in first-seen order) and total the project. */
export function computeProject(lines: LineInput[], project: ProjectAdjustments): ProjectTotals {
  assertBp("contingency", project.contingencyBp);
  const byCategory = new Map<string, CategoryTotal>();
  for (const input of lines) {
    const r = computeLine(input, project);
    let cat = byCategory.get(r.category);
    if (!cat) {
      cat = { category: r.category, lines: [], baseCentavos: 0, adjustedCentavos: 0, differenceCentavos: 0 };
      byCategory.set(r.category, cat);
    }
    cat.lines.push(r);
    cat.baseCentavos += r.baseCentavos;
    cat.adjustedCentavos += r.adjustedCentavos;
    cat.differenceCentavos += r.differenceCentavos;
  }
  const categories = [...byCategory.values()];
  const baseCentavos = categories.reduce((s, c) => s + c.baseCentavos, 0);
  const adjustedCentavos = categories.reduce((s, c) => s + c.adjustedCentavos, 0);
  const contingencyCentavos = Number(divRoundHalfUp(BigInt(adjustedCentavos) * BigInt(project.contingencyBp), BP));
  return {
    categories,
    baseCentavos,
    adjustedCentavos,
    differenceCentavos: adjustedCentavos - baseCentavos,
    contingencyBp: project.contingencyBp,
    contingencyCentavos,
    grandTotalCentavos: adjustedCentavos + contingencyCentavos,
  };
}
