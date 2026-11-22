// CSV export of the budget report (pure). Uses the same ProjectTotals as the on-screen report,
// so every amount in the file is identical to what is displayed.

import type { ProjectTotals } from "./engine.ts";
import { bpToPercentString, centavosToPlain, milliToNumber } from "./money.ts";
import { SAMPLE_LABEL } from "./sample-data.ts";

export function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function row(cells: (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(",");
}

const qty = (milli: number) => String(milliToNumber(milli));

export const CSV_HEADER = [
  "Category",
  "Work item",
  "Line",
  "Material",
  "Unit",
  "Quantity",
  "Wastage %",
  "Adjusted quantity",
  "Unit price",
  "Price source",
  "Escalation %",
  "Markup %",
  "Base cost",
  "Adjusted cost",
  "Difference",
];

export function buildBudgetCsv(
  project: { name: string; location: string | null; isSample: boolean },
  totals: ProjectTotals,
  currency: string,
  generatedAt: Date = new Date(),
): string {
  const lines: string[] = [];
  lines.push(row(["Project budget report"]));
  lines.push(row(["Project", project.name]));
  if (project.location) lines.push(row(["Location", project.location]));
  lines.push(row(["Currency", currency]));
  lines.push(row(["Generated", generatedAt.toISOString().slice(0, 10)]));
  if (project.isSample) lines.push(row(["Note", SAMPLE_LABEL]));
  lines.push("");
  lines.push(row(CSV_HEADER));
  for (const c of totals.categories) {
    for (const l of c.lines) {
      lines.push(
        row([
          c.category,
          l.workItemName,
          l.description,
          l.materialName ?? "",
          l.unit,
          qty(l.quantityMilli),
          bpToPercentString(l.wastageBp),
          qty(l.adjustedQuantityMilli),
          centavosToPlain(l.unitPriceCentavos),
          l.priceSource,
          bpToPercentString(l.escalationBp),
          bpToPercentString(l.markupBp),
          centavosToPlain(l.baseCentavos),
          centavosToPlain(l.adjustedCentavos),
          centavosToPlain(l.differenceCentavos),
        ]),
      );
    }
    lines.push(
      row([`${c.category} subtotal`, "", "", "", "", "", "", "", "", "", "", "",
        centavosToPlain(c.baseCentavos), centavosToPlain(c.adjustedCentavos), centavosToPlain(c.differenceCentavos)]),
    );
  }
  lines.push("");
  lines.push(row(["Base subtotal", centavosToPlain(totals.baseCentavos)]));
  lines.push(row(["Adjusted subtotal", centavosToPlain(totals.adjustedCentavos)]));
  lines.push(row(["Difference", centavosToPlain(totals.differenceCentavos)]));
  lines.push(row([`Contingency (${bpToPercentString(totals.contingencyBp)}%)`, centavosToPlain(totals.contingencyCentavos)]));
  lines.push(row(["Grand total", centavosToPlain(totals.grandTotalCentavos)]));
  // UTF-8 BOM so spreadsheet apps show symbols such as m³ correctly; CRLF line endings for Excel.
  return "﻿" + lines.join("\r\n") + "\r\n";
}
