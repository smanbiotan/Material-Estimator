import Link from "next/link";
import { notFound } from "next/navigation";
import { loadProjectData } from "@/server/project-data";
import { getFormulaDefaults, getSettings } from "@/server/settings";
import { deleteProject, updateProjectInfo } from "@/server/project-actions";
import { ProjectEditor } from "@/components/ProjectEditor";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SampleBadge } from "@/components/SampleNotice";
import { btn, btnDanger, card, input, label } from "@/components/ui";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isSafeInteger(projectId)) notFound();
  const [data, defaults, settings] = await Promise.all([loadProjectData(projectId), getFormulaDefaults(), getSettings()]);
  if (!data) notFound();
  const p = data.project;

  return (
    // Bottom padding keeps the last section ("Project details") above the fixed totals bar.
    <div className="space-y-4 pb-36 sm:pb-24">
      <Link href="/projects" className="text-sm text-amber-800 hover:underline">← Projects</Link>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{p.name} {p.isSample && <SampleBadge />}</h1>
          <p className="text-sm text-slate-600">{[p.location, p.description].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <ProjectEditor data={data} defaults={defaults} currency={settings.currency} locale={settings.locale} />

      <details className={card}>
        <summary className="cursor-pointer font-semibold">Project details</summary>
        <ActionForm action={updateProjectInfo} className="mt-3 space-y-3">
          <input type="hidden" name="id" value={p.id} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={label} htmlFor="p-name">Name</label>
              <input id="p-name" name="name" required defaultValue={p.name} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="p-loc">Location</label>
              <input id="p-loc" name="location" defaultValue={p.location ?? ""} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="p-desc">Description</label>
              <input id="p-desc" name="description" defaultValue={p.description ?? ""} className={input} />
            </div>
          </div>
          <button className={btn}>Save details</button>
        </ActionForm>
        <form action={deleteProject} className="mt-4">
          <input type="hidden" name="id" value={p.id} />
          <ConfirmButton className={btnDanger} message={`Delete project "${p.name}" and all its work items? This cannot be undone.`}>
            Delete project
          </ConfirmButton>
        </form>
      </details>
    </div>
  );
}
