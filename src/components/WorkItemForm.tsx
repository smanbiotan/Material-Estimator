"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Defaults } from "@/lib/defaults";
import { WORK_ITEM_META, WORK_ITEM_TYPES, takeoff, type WorkItemType } from "@/lib/formulas/takeoff";
import { formatQty, milliToNumber } from "@/lib/money";
import { saveWorkItem } from "@/server/project-actions";
import type { EditorWorkItem } from "@/lib/project-model";
import { btn, btnSecondary, input, label } from "./ui";
import { ParamFields, initialParams } from "./ParamFields";

const CATEGORY_SUGGESTIONS = [...new Set(Object.values(WORK_ITEM_META).map((m) => m.category))];

/** Add / edit a work item. Shows a live quantity preview computed with the same formulas as the server. */
export function WorkItemForm({
  projectId,
  defaults,
  existing,
  onDone,
}: {
  projectId: number;
  defaults: Defaults;
  existing?: EditorWorkItem;
  onDone: () => void;
}) {
  const router = useRouter();
  const [type, setType] = useState<WorkItemType>((existing?.type as WorkItemType) ?? "concrete-slab");
  const [name, setName] = useState(existing?.name ?? "");
  const [category, setCategory] = useState(existing?.category ?? WORK_ITEM_META["concrete-slab"].category);
  const [params, setParams] = useState<Record<string, string>>(() => {
    if (!existing) return initialParams("concrete-slab");
    const p = initialParams(existing.type as WorkItemType);
    for (const [k, v] of Object.entries(existing.params)) p[k] = String(v ?? "");
    return p;
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const preview = useMemo(() => {
    try {
      const filled = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== ""));
      return { result: takeoff(type, filled, defaults), error: null };
    } catch (e) {
      return { result: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [type, params, defaults]);

  function changeType(t: WorkItemType) {
    setType(t);
    setParams(initialParams(t));
    setCategory(WORK_ITEM_META[t].category);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await saveWorkItem({ projectId, workItemId: existing?.id, type, name, category, params });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={label} htmlFor="wi-type">Work item type</label>
          <select id="wi-type" className={input} value={type} disabled={!!existing} onChange={(e) => changeType(e.target.value as WorkItemType)}>
            {WORK_ITEM_TYPES.map((t) => (
              <option key={t} value={t}>{WORK_ITEM_META[t].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="wi-name">Name</label>
          <input id="wi-name" className={input} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 2F slab" />
        </div>
        <div>
          <label className={label} htmlFor="wi-cat">Work category (report group)</label>
          <input id="wi-cat" className={input} list="wi-cats" value={category} onChange={(e) => setCategory(e.target.value)} />
          <datalist id="wi-cats">
            {CATEGORY_SUGGESTIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>

      <ParamFields type={type} params={params} onChange={setParams} />

      <div className="rounded-md bg-slate-50 p-3 text-sm" aria-live="polite">
        <p className="mb-1 font-medium text-slate-700">Quantity preview</p>
        {preview.result ? (
          <ul className="grid grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2">
            {preview.result.info.map((i) => (
              <li key={i.label} className="text-slate-600">{i.label}: <strong className="tabular-nums">{formatQty(i.value)}</strong> {i.unit}</li>
            ))}
            {preview.result.lines.map((l) => (
              <li key={l.role}>{l.description}: <strong className="tabular-nums">{formatQty(milliToNumber(l.quantityMilli))}</strong> {l.unit}</li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">{preview.error}</p>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button className={btn} disabled={pending}>{pending ? "Saving…" : existing ? "Save work item" : "Add work item"}</button>
        <button type="button" className={btnSecondary} onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
