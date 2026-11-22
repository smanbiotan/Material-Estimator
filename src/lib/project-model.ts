// Plain, serialisable shapes shared by the server loader, the client editor, the report and CSV export.
// Pure: no React, no Prisma.

import { computeProject, type LineInput, type ProjectAdjustments, type ProjectTotals } from "./engine.ts";

export interface MaterialOption {
  id: number;
  code: string;
  name: string;
  unit: string;
  category: string;
  countable: boolean;
  defaultWastageBp: number;
  listPriceCentavos: number | null;
  isSample: boolean;
}

export interface EditorWorkItem {
  id: number;
  type: string;
  name: string;
  category: string;
  params: Record<string, unknown>;
  sortOrder: number;
}

export interface EditorLine {
  id: number;
  workItemId: number;
  role: string;
  description: string;
  unit: string;
  quantityMilli: number;
  materialId: number | null;
  priceOverrideCentavos: number | null;
  wastageBp: number | null;
  markupBp: number | null;
  escalationBp: number | null;
}

export interface ProjectInfo {
  id: number;
  name: string;
  location: string | null;
  description: string | null;
  isSample: boolean;
  /** ISO date-time when finalized; null while still editable */
  finalizedAt: string | null;
}

export interface ProjectData {
  project: ProjectInfo;
  adjustments: ProjectAdjustments;
  workItems: EditorWorkItem[];
  lines: EditorLine[];
  materials: MaterialOption[];
}

/** Convert editor state into engine inputs, ordered by work item then line. */
export function toLineInputs(workItems: EditorWorkItem[], lines: EditorLine[], materials: MaterialOption[]): LineInput[] {
  const matById = new Map(materials.map((m) => [m.id, m]));
  const order = [...workItems].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const wiIndex = new Map(order.map((w, i) => [w.id, i]));
  const wiById = new Map(workItems.map((w) => [w.id, w]));
  return [...lines]
    .filter((l) => wiById.has(l.workItemId))
    .sort((a, b) => (wiIndex.get(a.workItemId)! - wiIndex.get(b.workItemId)!) || a.id - b.id)
    .map((l) => {
      const wi = wiById.get(l.workItemId)!;
      const mat = l.materialId !== null ? matById.get(l.materialId) : undefined;
      return {
        id: l.id,
        category: wi.category,
        workItemName: wi.name,
        description: l.description,
        materialName: mat?.name ?? null,
        unit: mat?.unit ?? l.unit,
        quantityMilli: l.quantityMilli,
        countable: mat?.countable ?? false,
        listPriceCentavos: mat?.listPriceCentavos ?? null,
        priceOverrideCentavos: l.priceOverrideCentavos,
        materialDefaultWastageBp: mat?.defaultWastageBp ?? 0,
        wastageBp: l.wastageBp,
        markupBp: l.markupBp,
        escalationBp: l.escalationBp,
      };
    });
}

export function computeProjectData(d: Pick<ProjectData, "adjustments" | "workItems" | "lines" | "materials">): ProjectTotals {
  return computeProject(toLineInputs(d.workItems, d.lines, d.materials), d.adjustments);
}
