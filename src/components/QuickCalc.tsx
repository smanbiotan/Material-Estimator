"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Defaults } from "@/lib/defaults";
import { computeLine } from "@/lib/engine";
import { WORK_ITEM_META, takeoff, type WorkItemType } from "@/lib/formulas/takeoff";
import { formatMoney, formatQty, milliToNumber } from "@/lib/money";
import type { MaterialOption } from "@/lib/project-model";
import { createProjectNamed, saveWorkItem } from "@/server/project-actions";
import { ParamFields, initialParams } from "./ParamFields";
import { btn, card, input } from "./ui";

const NO_ADJ = { globalWastageBp: null, globalMarkupBp: 0, globalEscalationBp: 0, contingencyBp: 0 };

/** Stand-alone calculator: live quantities and cost estimate, then optionally save into a project. */
export function QuickCalc({
  type,
  defaults,
  materials,
  projects,
  currency,
  locale,
}: {
  type: WorkItemType;
  defaults: Defaults;
  materials: MaterialOption[];
  projects: { id: number; name: string }[];
  currency: string;
  locale: string;
}) {
  const meta = WORK_ITEM_META[type];
  const router = useRouter();
  const [params, setParams] = useState(() => initialParams(type));
  const [target, setTarget] = useState<string>(projects[0] ? String(projects[0].id) : "new");
  const [newName, setNewName] = useState("");
  const [itemName, setItemName] = useState(meta.label);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fmt = (c: number) => formatMoney(c, currency, locale);

  const result = useMemo(() => {
    try {
      const filled = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== ""));
      const t = takeoff(type, filled, defaults);
      const byCode = new Map(materials.map((m) => [m.code, m]));
      const rows = t.lines.map((l, i) => {
        const mat = byCode.get(l.defaultMaterialCode);
        const r = computeLine(
          {
            id: i, category: meta.category, workItemName: meta.label, description: l.description,
            materialName: mat?.name ?? null, unit: l.unit, quantityMilli: l.quantityMilli,
            countable: mat?.countable ?? false, listPriceCentavos: mat?.listPriceCentavos ?? null,
            priceOverrideCentavos: null, materialDefaultWastageBp: mat?.defaultWastageBp ?? 0,
            wastageBp: null, markupBp: null, escalationBp: null,
          },
          NO_ADJ,
        );
        return { line: l, mat, r };
      });
      return { info: t.info, rows, total: rows.reduce((s, x) => s + x.r.adjustedCentavos, 0), error: null };
    } catch (e) {
      return { info: [], rows: [], total: 0, error: e instanceof Error ? e.message : String(e) };
    }
  }, [type, params, defaults, materials, meta]);

  function save() {
    setError(null);
    start(async () => {
      let projectId = Number(target);
      if (target === "new") {
        const p = await createProjectNamed({ name: newName });
        if (!p.ok) return setError(p.error);
        projectId = p.id!;
      }
      const res = await saveWorkItem({ projectId, type, name: itemName || meta.label, category: meta.category, params });
      if (!res.ok) return setError(res.error);
      router.push(`/projects/${projectId}`);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <section className={`${card} space-y-4 lg:col-span-3`}>
        <ParamFields type={type} params={params} onChange={setParams} idPrefix="qc" />
        {result.info.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {result.info.map((i) => (
              <span key={i.label} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                {i.label}: <strong className="tabular-nums">{formatQty(i.value)}</strong> {i.unit}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className={`${card} space-y-3 lg:col-span-2`} aria-live="polite">
        <h2 className="font-semibold">Materials</h2>
        {result.error ? (
          <p className="text-sm text-slate-500">{result.error.startsWith("Missing value") ? "Enter the dimensions." : result.error}</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100 text-sm">
              {result.rows.map(({ line, mat, r }) => (
                <li key={line.role} className="flex items-baseline justify-between gap-3 py-2">
                  <span>
                    <span className="block font-medium">{line.description}</span>
                    <span className="text-xs text-slate-500">
                      {formatQty(milliToNumber(line.quantityMilli))} + {r.wastageBp / 100}% → {formatQty(milliToNumber(r.adjustedQuantityMilli))} {line.unit}
                    </span>
                  </span>
                  <span className="text-right tabular-nums">
                    {mat?.listPriceCentavos != null ? fmt(r.adjustedCentavos) : <span className="text-xs text-slate-400">no price</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
              <span className="text-sm text-slate-500">Estimated cost</span>
              <span className="text-2xl font-bold tabular-nums">{fmt(result.total)}</span>
            </div>
            <p className="text-xs text-slate-400">Includes default wastage. No markup or escalation.</p>
          </>
        )}

        <div className="space-y-2 border-t border-slate-200 pt-3">
          <p className="text-sm font-medium">Add to project</p>
          <input className={input} aria-label="Work item name" value={itemName} onChange={(e) => setItemName(e.target.value)} />
          <select className={input} aria-label="Project" value={target} onChange={(e) => setTarget(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
            <option value="new">+ New project…</option>
          </select>
          {target === "new" && (
            <input className={input} aria-label="New project name" placeholder="New project name" value={newName} onChange={(e) => setNewName(e.target.value)} />
          )}
          <button type="button" className={`${btn} w-full`} disabled={pending || !!result.error} onClick={save}>
            {pending ? "Saving…" : "Add to project"}
          </button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      </section>
    </div>
  );
}
