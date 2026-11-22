import { prisma } from "./db.ts";
import { latestEffectivePrice } from "../lib/prices.ts";
import type { MaterialOption, ProjectData } from "../lib/project-model.ts";

/**
 * Materials with their effective list price.
 * `asOf` (a finalized project's finalizedAt) freezes prices: only price rows that were already entered
 * and effective at that moment count, so later price-list changes never alter a finalized bill of materials.
 */
export async function loadMaterialOptions(asOf: Date | null = null): Promise<MaterialOption[]> {
  const materials = await prisma.material.findMany({ include: { prices: true }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  const priceFor = (rows: (typeof materials)[number]["prices"]) =>
    asOf ? latestEffectivePrice(rows.filter((r) => r.createdAt <= asOf), asOf) : latestEffectivePrice(rows);
  return materials.map((m) => ({
    id: m.id,
    code: m.code,
    name: m.name,
    unit: m.unit,
    category: m.category,
    countable: m.countable,
    defaultWastageBp: m.defaultWastageBp,
    listPriceCentavos: priceFor(m.prices)?.unitPriceCentavos ?? null,
    isSample: m.isSample,
  }));
}

export async function loadProjectData(projectId: number): Promise<ProjectData | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { workItems: { include: { lineItems: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
  });
  if (!project) return null;
  const materials = await loadMaterialOptions(project.finalizedAt);
  return {
    project: {
      id: project.id,
      name: project.name,
      location: project.location,
      description: project.description,
      isSample: project.isSample,
      finalizedAt: project.finalizedAt ? project.finalizedAt.toISOString() : null,
    },
    adjustments: {
      globalWastageBp: project.globalWastageBp,
      globalMarkupBp: project.globalMarkupBp,
      globalEscalationBp: project.globalEscalationBp,
      contingencyBp: project.contingencyBp,
    },
    workItems: project.workItems.map((w) => ({
      id: w.id,
      type: w.type,
      name: w.name,
      category: w.category,
      params: safeParse(w.params),
      sortOrder: w.sortOrder,
    })),
    lines: project.workItems.flatMap((w) =>
      w.lineItems.map((l) => ({
        id: l.id,
        workItemId: l.workItemId,
        role: l.role,
        description: l.description,
        unit: l.unit,
        quantityMilli: l.quantityMilli,
        materialId: l.materialId,
        priceOverrideCentavos: l.priceOverrideCentavos,
        wastageBp: l.wastageBp,
        markupBp: l.markupBp,
        escalationBp: l.escalationBp,
      })),
    ),
    materials,
  };
}

function safeParse(s: string): Record<string, unknown> {
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
