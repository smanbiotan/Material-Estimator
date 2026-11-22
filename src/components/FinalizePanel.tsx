"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { finalizeProject, unlockProject } from "@/server/project-actions";
import { btn, btnSecondary } from "./ui";

/** Finalize / unlock the bill of materials. Downloads appear once finalized. */
export function FinalizePanel({
  projectId,
  finalizedAt,
  hasLines,
  grandTotal,
}: {
  projectId: number;
  finalizedAt: string | null;
  hasLines: boolean;
  grandTotal: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      // Let any auto-save still waiting in the editor (500 ms debounce) reach the server first.
      await new Promise((r) => setTimeout(r, 700));
      const res = await action();
      if (!res.ok) setError(res.error ?? "Something went wrong");
      router.refresh();
    });
  }

  if (finalizedAt) {
    const date = new Date(finalizedAt).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-green-900">✓ Finalized · {date}</p>
          <p className="text-sm text-green-800">Total {grandTotal} · prices locked</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/projects/${projectId}/report/pdf`} className={btn} download>Download PDF</a>
          <a href={`/projects/${projectId}/report/csv`} className={btnSecondary} download>Download CSV</a>
          <button
            type="button"
            className="px-2 text-sm text-slate-600 underline-offset-2 hover:underline disabled:opacity-50"
            disabled={pending}
            onClick={() => window.confirm("Unlock to edit? Prices will follow the current price list again.") && run(() => unlockProject({ projectId }))}
          >
            {pending ? "Unlocking…" : "Unlock"}
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">Draft</p>
        <p className="text-sm text-slate-600">Finalize to lock prices and download.</p>
      </div>
      <button
        type="button"
        className={btn}
        disabled={pending || !hasLines}
        title={hasLines ? undefined : "Add a work item first"}
        onClick={() => window.confirm("Finalize materials? Quantities and prices will be locked.") && run(() => finalizeProject({ projectId }))}
      >
        {pending ? "Finalizing…" : "Finalize materials"}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
