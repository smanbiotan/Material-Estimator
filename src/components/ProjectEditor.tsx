"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Defaults } from "@/lib/defaults";
import type { LineResult, ProjectAdjustments } from "@/lib/engine";
import { WORK_ITEM_META, isWorkItemType, takeoff } from "@/lib/formulas/takeoff";
import { bpToPercentString, centavosToPlain, formatMoney, formatQty, milliToNumber } from "@/lib/money";
import { computeProjectData, type EditorLine, type EditorWorkItem, type MaterialOption, type ProjectData } from "@/lib/project-model";
import { deleteWorkItem, updateAdjustments, updateLine } from "@/server/project-actions";
import { FinalizePanel } from "./FinalizePanel";
import { MoneyInput, PercentInput } from "./inputs";
import { WorkItemForm } from "./WorkItemForm";
import { badge, btn, btnDanger, btnSecondary, card, th } from "./ui";

type SaveStatus = { state: "idle" | "saving" | "saved" | "error"; message?: string };

/** Debounced per-key saver: the latest edit for a key wins. */
function useSaver(delay = 500) {
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [status, setStatus] = useState<SaveStatus>({ state: "idle" });
  const inFlight = useRef(0);
  const schedule = useCallback(
    (key: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
      const prev = timers.current.get(key);
      if (prev) clearTimeout(prev);
      setStatus({ state: "saving" });
      timers.current.set(
        key,
        setTimeout(async () => {
          timers.current.delete(key);
          inFlight.current++;
          try {
            const res = await fn();
            inFlight.current--;
            if (!res.ok) setStatus({ state: "error", message: res.error });
            else if (inFlight.current === 0 && timers.current.size === 0) setStatus({ state: "saved" });
          } catch {
            inFlight.current--;
            setStatus({ state: "error", message: "Could not save — check your connection." });
          }
        }, delay),
      );
    },
    [delay],
  );
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);
  return { status, schedule };
}

function SourceHint({ source }: { source: string }) {
  if (source === "line") return <span className={`${badge} bg-amber-100 text-amber-800`}>this line</span>;
  if (source === "project") return <span className={`${badge} bg-slate-100 text-slate-600`}>project</span>;
  return <span className={`${badge} bg-slate-100 text-slate-600`}>material</span>;
}

function PriceHint({ source }: { source: LineResult["priceSource"] }) {
  if (source === "manual") return <span className={`${badge} bg-amber-100 text-amber-800`}>Manual</span>;
  if (source === "list") return <span className={`${badge} bg-green-100 text-green-800`}>Price list</span>;
  return <span className={`${badge} bg-red-100 text-red-700`}>No price</span>;
}

export function ProjectEditor({
  data,
  defaults,
  currency,
  locale,
}: {
  data: ProjectData;
  defaults: Defaults;
  currency: string;
  locale: string;
}) {
  const router = useRouter();
  const projectId = data.project.id;
  /** Finalized projects are read-only: inputs disabled, no add/edit/delete. */
  const locked = !!data.project.finalizedAt;
  const [adj, setAdj] = useState<ProjectAdjustments>(data.adjustments);
  const [lines, setLines] = useState<EditorLine[]>(data.lines);
  const adjRef = useRef(adj);
  const linesRef = useRef(lines);
  const { status, schedule } = useSaver();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  // Reset local state only when the takeoff itself changed on the server (work item added, edited
  // or deleted). A refresh that only echoes our own override saves must not overwrite newer edits.
  const structureKey = JSON.stringify([
    data.workItems.map((w) => [w.id, w.name, w.category, w.params]),
    data.lines.map((l) => [l.id, l.quantityMilli, l.description, l.materialId]),
  ]);
  const dataRef = useRef(data);
  dataRef.current = data;
  useEffect(() => {
    const d = dataRef.current;
    setLines(d.lines);
    linesRef.current = d.lines;
    // Keep the current adjustments (they may have unsaved edits) — they are never changed by a work item save.
  }, [structureKey]);

  const { workItems, materials } = data;
  const fmt = useCallback((c: number) => formatMoney(c, currency, locale), [currency, locale]);

  // Recalculated synchronously on every edit — this is what makes totals update instantly.
  const totals = useMemo(() => computeProjectData({ adjustments: adj, workItems, lines, materials }), [adj, workItems, lines, materials]);
  const resultById = useMemo(() => new Map(totals.categories.flatMap((c) => c.lines).map((l) => [l.id, l])), [totals]);

  const materialsByCategory = useMemo(() => {
    const groups = new Map<string, MaterialOption[]>();
    for (const m of materials) groups.set(m.category, [...(groups.get(m.category) ?? []), m]);
    return [...groups.entries()];
  }, [materials]);

  function setAdjustment(patch: Partial<ProjectAdjustments>) {
    const next = { ...adjRef.current, ...patch };
    adjRef.current = next;
    setAdj(next);
    schedule("adjustments", () => updateAdjustments({ projectId, ...adjRef.current }));
  }

  function setLine(id: number, patch: Partial<EditorLine>) {
    const next = linesRef.current.map((l) => (l.id === id ? { ...l, ...patch } : l));
    linesRef.current = next;
    setLines(next);
    schedule(`line-${id}`, () => {
      const l = linesRef.current.find((x) => x.id === id)!;
      return updateLine({
        projectId,
        lineId: id,
        materialId: l.materialId,
        priceOverrideCentavos: l.priceOverrideCentavos,
        wastageBp: l.wastageBp,
        markupBp: l.markupBp,
        escalationBp: l.escalationBp,
      });
    });
  }

  function removeWorkItem(w: EditorWorkItem) {
    if (!window.confirm(`Delete work item "${w.name}" and its material lines? This cannot be undone.`)) return;
    startTransition(async () => {
      const res = await deleteWorkItem({ projectId, workItemId: w.id });
      if (!res.ok) window.alert(res.error);
      router.refresh();
    });
  }

  const sortedItems = [...workItems].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const linesByItem = (id: number) => lines.filter((l) => l.workItemId === id).sort((a, b) => a.id - b.id);

  // Plain render function (not a component) so the select is not remounted on every keystroke.
  function materialSelect(line: EditorLine) {
    return (
      <select
        disabled={locked}
        aria-label={`Material for ${line.description}`}
        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-base disabled:bg-slate-50 sm:text-sm"
        value={line.materialId ?? ""}
        onChange={(e) => setLine(line.id, { materialId: e.target.value === "" ? null : Number(e.target.value) })}
      >
        <option value="">— no material —</option>
        {materialsByCategory.map(([cat, list]) => (
          <optgroup key={cat} label={cat}>
            {list.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.unit}){m.listPriceCentavos === null ? " – no price" : ""}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    );
  }

  function inheritedWastage(line: EditorLine): number {
    if (adj.globalWastageBp !== null) return adj.globalWastageBp;
    return materials.find((m) => m.id === line.materialId)?.defaultWastageBp ?? 0;
  }

  const diffClass = (c: number) => (c > 0 ? "text-red-700" : c < 0 ? "text-green-700" : "text-slate-600");

  return (
    <div className="space-y-4">
      <FinalizePanel projectId={projectId} finalizedAt={data.project.finalizedAt} hasLines={lines.length > 0} grandTotal={fmt(totals.grandTotalCentavos)} />
      {/* Global adjustments */}
      <section className={card} aria-labelledby="adj-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="adj-h" className="font-semibold">Project adjustments</h2>
          <SaveIndicator status={status} />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Wastage % <span className="font-normal text-slate-400">(blank = default)</span></span>
            <PercentInput disabled={locked} ariaLabel="Global wastage percent" nullable min={0} max={100} placeholder="default" value={adj.globalWastageBp} onChange={(v) => setAdjustment({ globalWastageBp: v })} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Escalation %</span>
            <PercentInput disabled={locked} ariaLabel="Global escalation percent" value={adj.globalEscalationBp} onChange={(v) => setAdjustment({ globalEscalationBp: v ?? 0 })} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Markup %</span>
            <PercentInput disabled={locked} ariaLabel="Global markup percent" value={adj.globalMarkupBp} onChange={(v) => setAdjustment({ globalMarkupBp: v ?? 0 })} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Contingency %</span>
            <PercentInput disabled={locked} ariaLabel="Contingency percent" min={0} max={100} value={adj.contingencyBp} onChange={(v) => setAdjustment({ contingencyBp: v ?? 0 })} />
          </label>
        </div>
      </section>

      {/* Category subtotals */}
      <section className={`${card} p-0`} aria-labelledby="tot-h">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h2 id="tot-h" className="font-semibold">Totals by work category</h2>
          <Link href={`/projects/${projectId}/report`} className={btnSecondary}>Budget report →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[480px] text-sm">
            <thead className="border-y border-slate-200 bg-slate-50">
              <tr>
                <th className={th}>Category</th>
                <th className={`${th} text-right`}>Base</th>
                <th className={`${th} text-right`}>Adjusted</th>
                <th className={`${th} text-right`}>Difference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {totals.categories.map((c) => (
                <tr key={c.category}>
                  <td className="px-3 py-2">{c.category}</td>
                  <td className="px-3 py-2 text-right">{fmt(c.baseCentavos)}</td>
                  <td className="px-3 py-2 text-right">{fmt(c.adjustedCentavos)}</td>
                  <td className={`px-3 py-2 text-right ${diffClass(c.differenceCentavos)}`}>{fmt(c.differenceCentavos)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 font-semibold tabular-nums">
              <tr>
                <td className="px-3 py-2">Subtotal</td>
                <td className="px-3 py-2 text-right">{fmt(totals.baseCentavos)}</td>
                <td className="px-3 py-2 text-right">{fmt(totals.adjustedCentavos)}</td>
                <td className={`px-3 py-2 text-right ${diffClass(totals.differenceCentavos)}`}>{fmt(totals.differenceCentavos)}</td>
              </tr>
              <tr className="font-normal">
                <td className="px-3 py-1" colSpan={2}>Contingency ({bpToPercentString(totals.contingencyBp)}% of adjusted)</td>
                <td className="px-3 py-1 text-right">{fmt(totals.contingencyCentavos)}</td>
                <td />
              </tr>
              <tr className="text-base">
                <td className="px-3 py-2" colSpan={2}>Grand total</td>
                <td className="px-3 py-2 text-right">{fmt(totals.grandTotalCentavos)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Work items */}
      <section aria-labelledby="wi-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="wi-h" className="text-lg font-semibold">Quantity takeoff</h2>
          {!adding && !locked && (
            <button className={btn} onClick={() => { setAdding(true); setEditingId(null); }}>+ Add work item</button>
          )}
        </div>
        {adding && (
          <div className={card}>
            <h3 className="mb-3 font-semibold">New work item</h3>
            <WorkItemForm projectId={projectId} defaults={defaults} onDone={() => setAdding(false)} />
          </div>
        )}
        {sortedItems.length === 0 && !adding && <p className="text-sm text-slate-600">No work items yet.</p>}

        {sortedItems.map((w) => {
          const type = isWorkItemType(w.type) ? w.type : null;
          let info: { label: string; value: number; unit: string }[] = [];
          if (type) {
            try {
              info = takeoff(type, w.params, defaults).info;
            } catch {
              info = [];
            }
          }
          const itemLines = linesByItem(w.id);
          return (
            <article key={w.id} className={`${card} p-0`}>
              <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div>
                  <h3 className="font-semibold">{w.name}</h3>
                  <p className="text-xs text-slate-500">
                    {type ? WORK_ITEM_META[type].label : w.type} · {w.category}
                    {info.map((i) => (
                      <span key={i.label}> · {i.label}: <strong className="tabular-nums">{formatQty(i.value)}</strong> {i.unit}</span>
                    ))}
                  </p>
                </div>
                {!locked && (
                  <div className="flex gap-2">
                    <button className={btnSecondary} onClick={() => { setEditingId(w.id); setAdding(false); }}>Edit</button>
                    <button className={btnDanger} onClick={() => removeWorkItem(w)}>Delete</button>
                  </div>
                )}
              </header>
              {editingId === w.id && (
                <div className="border-b border-slate-100 bg-amber-50/40 p-4">
                  <WorkItemForm projectId={projectId} defaults={defaults} existing={w} onDone={() => setEditingId(null)} />
                </div>
              )}

              {/* Phone: one card per line */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {itemLines.map((l) => {
                  const r = resultById.get(l.id);
                  if (!r) return null;
                  return (
                    <li key={l.id} className="space-y-2 px-4 py-3 text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-medium">{l.description}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatQty(milliToNumber(l.quantityMilli))} → <strong>{formatQty(milliToNumber(r.adjustedQuantityMilli))}</strong> {r.unit}
                        </p>
                      </div>
                      {materialSelect(l)}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <span className="mb-0.5 flex items-center gap-1 text-xs text-slate-600">Unit price <PriceHint source={r.priceSource} /></span>
                          <MoneyInput disabled={locked} ariaLabel={`Unit price for ${l.description}`} value={l.priceOverrideCentavos} placeholder={r.priceSource === "manual" ? "" : centavosToPlain(r.unitPriceCentavos)} onChange={(v) => setLine(l.id, { priceOverrideCentavos: v })} />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 flex items-center gap-1 text-xs text-slate-600">Wastage <SourceHint source={r.wastageSource} /></span>
                          <PercentInput disabled={locked} ariaLabel={`Wastage for ${l.description}`} nullable min={0} max={100} value={l.wastageBp} placeholder={bpToPercentString(inheritedWastage(l))} onChange={(v) => setLine(l.id, { wastageBp: v })} />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 flex items-center gap-1 text-xs text-slate-600">Escalation <SourceHint source={r.escalationSource} /></span>
                          <PercentInput disabled={locked} ariaLabel={`Escalation for ${l.description}`} nullable value={l.escalationBp} placeholder={bpToPercentString(adj.globalEscalationBp)} onChange={(v) => setLine(l.id, { escalationBp: v })} />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 flex items-center gap-1 text-xs text-slate-600">Markup <SourceHint source={r.markupSource} /></span>
                          <PercentInput disabled={locked} ariaLabel={`Markup for ${l.description}`} nullable value={l.markupBp} placeholder={bpToPercentString(adj.globalMarkupBp)} onChange={(v) => setLine(l.id, { markupBp: v })} />
                        </label>
                      </div>
                      <dl className="grid grid-cols-3 gap-2 rounded bg-slate-50 p-2 text-xs tabular-nums">
                        <div><dt className="text-slate-500">Base</dt><dd className="font-medium">{fmt(r.baseCentavos)}</dd></div>
                        <div><dt className="text-slate-500">Adjusted</dt><dd className="font-semibold">{fmt(r.adjustedCentavos)}</dd></div>
                        <div><dt className="text-slate-500">Difference</dt><dd className={`font-medium ${diffClass(r.differenceCentavos)}`}>{fmt(r.differenceCentavos)}</dd></div>
                      </dl>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop: table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className={`${th} w-[26%]`}>Line / material</th>
                      <th className={`${th} text-right`}>Qty</th>
                      <th className={`${th} w-24 text-right`}>Wastage</th>
                      <th className={`${th} text-right`}>Adj. qty</th>
                      <th className={`${th} w-28 text-right`}>Unit price</th>
                      <th className={`${th} w-24 text-right`}>Escal.</th>
                      <th className={`${th} w-24 text-right`}>Markup</th>
                      <th className={`${th} text-right`}>Base</th>
                      <th className={`${th} text-right`}>Adjusted</th>
                      <th className={`${th} text-right`}>Diff.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {itemLines.map((l) => {
                      const r = resultById.get(l.id);
                      if (!r) return null;
                      return (
                        <tr key={l.id} className="align-top">
                          <td className="px-3 py-2">
                            <p className="mb-1 font-medium">{l.description}</p>
                            {materialSelect(l)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 pt-9 text-right">{formatQty(milliToNumber(l.quantityMilli))} {r.unit}</td>
                          <td className="px-2 py-2 pt-8">
                            <PercentInput disabled={locked} ariaLabel={`Wastage for ${l.description}`} nullable min={0} max={100} value={l.wastageBp} placeholder={bpToPercentString(inheritedWastage(l))} onChange={(v) => setLine(l.id, { wastageBp: v })} />
                            <div className="mt-0.5 text-right"><SourceHint source={r.wastageSource} /></div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 pt-9 text-right font-medium">{formatQty(milliToNumber(r.adjustedQuantityMilli))} {r.unit}</td>
                          <td className="px-2 py-2 pt-8">
                            <MoneyInput disabled={locked} ariaLabel={`Unit price for ${l.description}`} value={l.priceOverrideCentavos} placeholder={r.priceSource === "manual" ? "" : centavosToPlain(r.unitPriceCentavos)} onChange={(v) => setLine(l.id, { priceOverrideCentavos: v })} />
                            <div className="mt-0.5 text-right"><PriceHint source={r.priceSource} /></div>
                          </td>
                          <td className="px-2 py-2 pt-8">
                            <PercentInput disabled={locked} ariaLabel={`Escalation for ${l.description}`} nullable value={l.escalationBp} placeholder={bpToPercentString(adj.globalEscalationBp)} onChange={(v) => setLine(l.id, { escalationBp: v })} />
                            <div className="mt-0.5 text-right"><SourceHint source={r.escalationSource} /></div>
                          </td>
                          <td className="px-2 py-2 pt-8">
                            <PercentInput disabled={locked} ariaLabel={`Markup for ${l.description}`} nullable value={l.markupBp} placeholder={bpToPercentString(adj.globalMarkupBp)} onChange={(v) => setLine(l.id, { markupBp: v })} />
                            <div className="mt-0.5 text-right"><SourceHint source={r.markupSource} /></div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 pt-9 text-right">{fmt(r.baseCentavos)}</td>
                          <td className="whitespace-nowrap px-3 py-2 pt-9 text-right font-semibold">{fmt(r.adjustedCentavos)}</td>
                          <td className={`whitespace-nowrap px-3 py-2 pt-9 text-right ${diffClass(r.differenceCentavos)}`}>{fmt(r.differenceCentavos)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          );
        })}
      </section>

      {/* Always-visible totals bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] backdrop-blur print:hidden">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-1 px-4 py-2 text-sm tabular-nums sm:grid-cols-4">
          <div><span className="block text-xs text-slate-500">Base</span>{fmt(totals.baseCentavos)}</div>
          <div><span className="block text-xs text-slate-500">Adjusted</span>{fmt(totals.adjustedCentavos)}</div>
          <div className={diffClass(totals.differenceCentavos)}><span className="block text-xs text-slate-500">Difference</span>{fmt(totals.differenceCentavos)}</div>
          <div className="font-bold" data-testid="grand-total"><span className="block text-xs font-normal text-slate-500">Grand total (+{bpToPercentString(totals.contingencyBp)}% contingency)</span>{fmt(totals.grandTotalCentavos)}</div>
        </div>
      </div>
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status.state === "idle") return <span className="text-xs text-slate-400">Auto-saves</span>;
  if (status.state === "saving") return <span className="text-xs text-slate-500" role="status">Saving…</span>;
  if (status.state === "saved") return <span className="text-xs text-green-700" role="status">All changes saved</span>;
  return <span className="text-xs text-red-700" role="alert">Not saved: {status.message}</span>;
}
