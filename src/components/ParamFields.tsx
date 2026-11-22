"use client";

import { CONCRETE_CLASSES } from "@/lib/defaults";
import { WORK_ITEM_META, type WorkItemType } from "@/lib/formulas/takeoff";
import { input, label } from "./ui";

/** Starting form values for a work item type (pre-filled conveniences, not formula defaults). */
export function initialParams(type: WorkItemType): Record<string, string> {
  const p: Record<string, string> = {};
  for (const f of WORK_ITEM_META[type].fields) {
    p[f.key] = f.defaultValue ?? (f.kind === "choice" ? String(f.options?.[0] ?? "") : "");
  }
  return p;
}

/** The dimension inputs for one work item type. */
export function ParamFields({
  type,
  params,
  onChange,
  idPrefix = "wi",
}: {
  type: WorkItemType;
  params: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  idPrefix?: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {WORK_ITEM_META[type].fields.map((f) => {
        const id = `${idPrefix}-${f.key}`;
        const set = (v: string) => onChange({ ...params, [f.key]: v });
        return (
          <div key={f.key}>
            <label className={label} htmlFor={id}>
              {f.label} {f.unit && <span className="font-normal text-slate-500">({f.unit})</span>}
            </label>
            {f.kind === "concreteClass" ? (
              <select id={id} className={input} value={params[f.key] ?? ""} onChange={(e) => set(e.target.value)}>
                {CONCRETE_CLASSES.map((c) => (
                  <option key={c} value={c}>Class {c}</option>
                ))}
              </select>
            ) : f.kind === "choice" ? (
              <select id={id} className={input} value={params[f.key] ?? ""} onChange={(e) => set(e.target.value)}>
                {(f.options ?? []).map((o) => (
                  <option key={o} value={String(o)}>{o.toFixed(2).replace(/0$/, "")} {f.unit}</option>
                ))}
              </select>
            ) : (
              <input
                id={id}
                className={input}
                type="number"
                inputMode="decimal"
                min={f.min}
                step={f.step ?? "any"}
                required={!f.optional}
                value={params[f.key] ?? ""}
                onChange={(e) => set(e.target.value)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
