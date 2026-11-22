"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "./db.ts";
import { getFormulaDefaults } from "./settings.ts";
import { FormError, handle, int, optStr, str, type ActionState } from "./form.ts";
import { WORK_ITEM_META, isWorkItemType, takeoff } from "../lib/formulas/takeoff.ts";

export type Result = { ok: true; id?: number } | { ok: false; error: string };

function fail(e: unknown): Result {
  const msg = e instanceof Error ? e.message : String(e);
  return { ok: false, error: msg };
}

function checkBp(name: string, v: unknown, { nullable, min, max }: { nullable: boolean; min: number; max: number }): number | null {
  if (v === null && nullable) return null;
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min || v > max) {
    throw new Error(`${name} is out of range`);
  }
  return v;
}

function revalidateProject(projectId: number) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/report`);
  revalidatePath("/projects");
}

/** Every edit to quantities, prices or adjustments is refused while the project is finalized. */
async function assertEditable(projectId: number) {
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { finalizedAt: true } });
  if (!p) throw new FormError("Project not found");
  if (p.finalizedAt) throw new FormError("This project is finalized. Unlock it to make changes.");
}

// ---------- Finalize ----------

/** Lock the bill of materials. Prices are frozen at the price list as of this moment. */
export async function finalizeProject(input: { projectId: number }): Promise<Result> {
  try {
    const count = await prisma.lineItem.count({ where: { workItem: { projectId: input.projectId } } });
    if (count === 0) throw new FormError("Add at least one work item before finalizing.");
    await prisma.project.update({ where: { id: input.projectId }, data: { finalizedAt: new Date() } });
    revalidateProject(input.projectId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Unlock for editing. Lines that use the price list go back to today's prices. */
export async function unlockProject(input: { projectId: number }): Promise<Result> {
  try {
    await prisma.project.update({ where: { id: input.projectId }, data: { finalizedAt: null } });
    revalidateProject(input.projectId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ---------- Projects ----------

export async function createProject(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = 0;
  const state = await handle(async () => {
    const p = await prisma.project.create({
      data: { name: str(fd, "name", { required: true }), location: optStr(fd, "location"), description: optStr(fd, "description"), contingencyBp: 500 },
    });
    id = p.id;
  });
  if (id) {
    revalidatePath("/projects");
    redirect(`/projects/${id}`);
  }
  return state;
}

/** Create a project by name (used by the quick calculators). */
export async function createProjectNamed(input: { name: string }): Promise<Result> {
  try {
    const name = input.name.trim();
    if (!name) throw new FormError("Project name is required");
    if (name.length > 200) throw new FormError("Project name is too long");
    const p = await prisma.project.create({ data: { name, contingencyBp: 500 } });
    revalidatePath("/projects");
    return { ok: true, id: p.id };
  } catch (e) {
    return fail(e);
  }
}

export async function updateProjectInfo(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    const id = int(fd, "id");
    await prisma.project.update({
      where: { id },
      data: { name: str(fd, "name", { required: true }), location: optStr(fd, "location"), description: optStr(fd, "description", ) },
    });
    revalidateProject(id);
    return "Project details saved";
  });
}

export async function deleteProject(fd: FormData): Promise<void> {
  await prisma.project.delete({ where: { id: int(fd, "id") } });
  revalidatePath("/projects");
  redirect("/projects");
}

export async function updateAdjustments(input: {
  projectId: number;
  globalWastageBp: number | null;
  globalMarkupBp: number;
  globalEscalationBp: number;
  contingencyBp: number;
}): Promise<Result> {
  try {
    await assertEditable(input.projectId);
    await prisma.project.update({
      where: { id: input.projectId },
      data: {
        globalWastageBp: checkBp("Wastage", input.globalWastageBp, { nullable: true, min: 0, max: 10_000 }),
        globalMarkupBp: checkBp("Markup", input.globalMarkupBp, { nullable: false, min: -9_999, max: 100_000 })!,
        globalEscalationBp: checkBp("Escalation", input.globalEscalationBp, { nullable: false, min: -9_999, max: 100_000 })!,
        contingencyBp: checkBp("Contingency", input.contingencyBp, { nullable: false, min: 0, max: 10_000 })!,
      },
    });
    // No revalidatePath here: any revalidation refreshes the open editor and could overwrite values
    // typed while this save was in flight. Report and home pages are dynamic and read fresh data.
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ---------- Work items ----------

/** Create or update a work item and regenerate its material lines (keeping each line's overrides). */
export async function saveWorkItem(input: {
  projectId: number;
  workItemId?: number;
  type: string;
  name: string;
  category: string;
  params: Record<string, unknown>;
}): Promise<Result> {
  try {
    await assertEditable(input.projectId);
    if (!isWorkItemType(input.type)) throw new FormError("Unknown work item type");
    const name = input.name.trim();
    const category = input.category.trim() || WORK_ITEM_META[input.type].category;
    if (!name) throw new FormError("Name is required");
    if (name.length > 200 || category.length > 100) throw new FormError("Name or category is too long");

    // Keep only known fields for this type.
    const params: Record<string, unknown> = {};
    for (const f of WORK_ITEM_META[input.type].fields) {
      const v = input.params[f.key];
      if (v !== undefined && v !== null && v !== "") params[f.key] = f.kind === "concreteClass" ? String(v) : Number(v);
    }
    const defaults = await getFormulaDefaults();
    const result = takeoff(input.type, params, defaults); // throws with a readable message on bad input

    const materials = await prisma.material.findMany({ select: { id: true, code: true } });
    const idByCode = new Map(materials.map((m) => [m.code, m.id]));

    const id = await prisma.$transaction(async (tx) => {
      let workItemId = input.workItemId;
      if (workItemId) {
        const existing = await tx.workItem.findFirst({ where: { id: workItemId, projectId: input.projectId } });
        if (!existing) throw new FormError("Work item not found");
        if (existing.type !== input.type) throw new FormError("The type of an existing work item cannot change");
        await tx.workItem.update({ where: { id: workItemId }, data: { name, category, params: JSON.stringify(params) } });
      } else {
        const max = await tx.workItem.aggregate({ where: { projectId: input.projectId }, _max: { sortOrder: true } });
        const wi = await tx.workItem.create({
          data: { projectId: input.projectId, type: input.type, name, category, params: JSON.stringify(params), sortOrder: (max._max.sortOrder ?? -1) + 1 },
        });
        workItemId = wi.id;
      }
      const existingLines = await tx.lineItem.findMany({ where: { workItemId } });
      const roles = new Set(result.lines.map((l) => l.role));
      for (const l of result.lines) {
        const prev = existingLines.find((e) => e.role === l.role);
        const defaultMaterialId = idByCode.get(l.defaultMaterialCode) ?? null;
        if (prev) {
          // Description changes when e.g. the rebar diameter changes; re-pick the default material in that case.
          const materialId = prev.description !== l.description ? (defaultMaterialId ?? prev.materialId) : prev.materialId;
          await tx.lineItem.update({ where: { id: prev.id }, data: { quantityMilli: l.quantityMilli, description: l.description, unit: l.unit, materialId } });
        } else {
          await tx.lineItem.create({
            data: { workItemId: workItemId!, role: l.role, description: l.description, unit: l.unit, quantityMilli: l.quantityMilli, materialId: defaultMaterialId },
          });
        }
      }
      const stale = existingLines.filter((e) => !roles.has(e.role)).map((e) => e.id);
      if (stale.length) await tx.lineItem.deleteMany({ where: { id: { in: stale } } });
      return workItemId!;
    });

    revalidateProject(input.projectId);
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteWorkItem(input: { projectId: number; workItemId: number }): Promise<Result> {
  try {
    await assertEditable(input.projectId);
    await prisma.workItem.deleteMany({ where: { id: input.workItemId, projectId: input.projectId } });
    revalidateProject(input.projectId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ---------- Line items ----------

export async function updateLine(input: {
  projectId: number;
  lineId: number;
  materialId: number | null;
  priceOverrideCentavos: number | null;
  wastageBp: number | null;
  markupBp: number | null;
  escalationBp: number | null;
}): Promise<Result> {
  try {
    await assertEditable(input.projectId);
    if (input.priceOverrideCentavos !== null && (!Number.isSafeInteger(input.priceOverrideCentavos) || input.priceOverrideCentavos < 0)) {
      throw new Error("Price is invalid");
    }
    if (input.materialId !== null && !Number.isSafeInteger(input.materialId)) throw new Error("Material is invalid");
    const line = await prisma.lineItem.findFirst({ where: { id: input.lineId, workItem: { projectId: input.projectId } } });
    if (!line) throw new Error("Line not found");
    await prisma.lineItem.update({
      where: { id: input.lineId },
      data: {
        materialId: input.materialId,
        priceOverrideCentavos: input.priceOverrideCentavos,
        wastageBp: checkBp("Wastage", input.wastageBp, { nullable: true, min: 0, max: 10_000 }),
        markupBp: checkBp("Markup", input.markupBp, { nullable: true, min: -9_999, max: 100_000 }),
        escalationBp: checkBp("Escalation", input.escalationBp, { nullable: true, min: -9_999, max: 100_000 }),
      },
    });
    return { ok: true }; // no revalidatePath — see updateAdjustments
  } catch (e) {
    return fail(e);
  }
}
