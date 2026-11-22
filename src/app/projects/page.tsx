import Link from "next/link";
import { prisma } from "@/server/db";
import { getSettings } from "@/server/settings";
import { loadProjectData } from "@/server/project-data";
import { createProject } from "@/server/project-actions";
import { computeProjectData } from "@/lib/project-model";
import { formatMoney } from "@/lib/money";
import { ActionForm } from "@/components/ActionForm";
import { SampleBadge } from "@/components/SampleNotice";
import { btn, card, input } from "@/components/ui";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const [projects, settings] = await Promise.all([
    prisma.project.findMany({ orderBy: { updatedAt: "desc" }, include: { _count: { select: { workItems: true } } } }),
    getSettings(),
  ]);
  const totals = await Promise.all(
    projects.map(async (p) => {
      const d = await loadProjectData(p.id);
      return d ? computeProjectData(d).grandTotalCentavos : 0;
    }),
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Projects</h1>

      <ActionForm action={createProject} className="flex flex-col gap-2 sm:flex-row">
        <input name="name" required aria-label="Project name" placeholder="New project name" className={input} />
        <input name="location" aria-label="Location" placeholder="Location (optional)" className={input} />
        <button className={`${btn} shrink-0`}>Create</button>
      </ActionForm>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p, i) => (
          <li key={p.id}>
            <Link href={`/projects/${p.id}`} className={`${card} flex h-full flex-col gap-1 transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{p.name}</p>
                {p.finalizedAt ? (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-800">Finalized</span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">Draft</span>
                )}
              </div>
              <p className="text-sm text-slate-500">{p.location ?? "—"} · {p._count.workItems} items {p.isSample && <SampleBadge />}</p>
              <p className="mt-auto pt-2 text-lg font-bold tabular-nums">{formatMoney(totals[i], settings.currency, settings.locale)}</p>
            </Link>
          </li>
        ))}
      </ul>
      {projects.length === 0 && <p className="text-sm text-slate-500">No projects yet.</p>}
    </div>
  );
}
