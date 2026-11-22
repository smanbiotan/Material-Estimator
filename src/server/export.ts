import { loadProjectData } from "./project-data.ts";
import { getSettings } from "./settings.ts";
import { computeProjectData, type ProjectData } from "../lib/project-model.ts";
import type { ProjectTotals } from "../lib/engine.ts";

export type ExportData = { data: ProjectData; totals: ProjectTotals; currency: string; filename: string };

/** Load a finalized project for download, or return an error Response. */
export async function loadForExport(id: string, ext: "csv" | "pdf"): Promise<ExportData | Response> {
  const projectId = Number(id);
  if (!Number.isSafeInteger(projectId)) return new Response("Not found", { status: 404 });
  const [data, settings] = await Promise.all([loadProjectData(projectId), getSettings()]);
  if (!data) return new Response("Not found", { status: 404 });
  if (!data.project.finalizedAt) {
    return new Response("Finalize the materials first, then download.", { status: 409, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const slug = data.project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  return { data, totals: computeProjectData(data), currency: settings.currency, filename: `${slug}-bill-of-materials.${ext}` };
}
