import Link from "next/link";
import { notFound } from "next/navigation";
import { loadProjectData } from "@/server/project-data";
import { getSettings } from "@/server/settings";
import { computeProjectData } from "@/lib/project-model";
import { bpToPercentString, formatMoney, formatQty, milliToNumber } from "@/lib/money";
import { SAMPLE_LABEL } from "@/lib/sample-data";
import { btn, btnSecondary, card } from "@/components/ui";

export const metadata = { title: "Budget report" };

const cell = "px-2 py-1.5 align-top";
const num = `${cell} text-right tabular-nums whitespace-nowrap`;
const head = "px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isSafeInteger(projectId)) notFound();
  const [data, settings] = await Promise.all([loadProjectData(projectId), getSettings()]);
  if (!data) notFound();
  const totals = computeProjectData(data);
  const fmt = (c: number) => formatMoney(c, settings.currency, settings.locale);
  const p = data.project;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/projects/${p.id}`} className="text-sm text-amber-800 hover:underline">← Back to takeoff</Link>
        <div className="flex flex-wrap gap-2">
          {p.finalizedAt ? (
            <>
              <a href={`/projects/${p.id}/report/pdf`} className={btn} download>Download PDF</a>
              <a href={`/projects/${p.id}/report/csv`} className={btnSecondary} download>Download CSV</a>
            </>
          ) : (
            <Link href={`/projects/${p.id}`} className={btnSecondary}>Finalize to download</Link>
          )}
        </div>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-bold">Bill of materials</h1>
        <p className="text-sm text-slate-700">
          <strong>{p.name}</strong>
          {p.location && ` · ${p.location}`} · Generated {today} · Currency {settings.currency}
        </p>
        {p.isSample && <p className="text-sm font-medium text-amber-800">{SAMPLE_LABEL}</p>}
      </header>

      {/* Summary */}
      <section className={`${card} report-card grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6`}>
        <div><p className="text-xs text-slate-500">Base subtotal</p><p className="font-semibold tabular-nums">{fmt(totals.baseCentavos)}</p></div>
        <div><p className="text-xs text-slate-500">Adjusted subtotal</p><p className="font-semibold tabular-nums">{fmt(totals.adjustedCentavos)}</p></div>
        <div><p className="text-xs text-slate-500">Difference</p><p className="font-semibold tabular-nums">{fmt(totals.differenceCentavos)}</p></div>
        <div><p className="text-xs text-slate-500">Contingency ({bpToPercentString(totals.contingencyBp)}%)</p><p className="font-semibold tabular-nums">{fmt(totals.contingencyCentavos)}</p></div>
        <div className="col-span-2"><p className="text-xs text-slate-500">Grand total</p><p className="text-xl font-bold tabular-nums" data-testid="report-grand-total">{fmt(totals.grandTotalCentavos)}</p></div>
      </section>

      {/* Bill of materials */}
      <section className={`${card} report-card overflow-x-auto p-0`}>
        <table className="report-table w-full min-w-[900px] text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={head}>Work item / line</th>
              <th className={head}>Material</th>
              <th className={`${head} text-right`}>Qty</th>
              <th className={`${head} text-right`}>Wastage</th>
              <th className={`${head} text-right`}>Adj. qty</th>
              <th className={`${head} text-right`}>Unit price</th>
              <th className={`${head} text-right`}>Escal.</th>
              <th className={`${head} text-right`}>Markup</th>
              <th className={`${head} text-right`}>Base</th>
              <th className={`${head} text-right`}>Adjusted</th>
              <th className={`${head} text-right`}>Diff.</th>
            </tr>
          </thead>
          {totals.categories.map((c) => (
            <tbody key={c.category} className="border-b border-slate-200">
              <tr className="bg-slate-100">
                <th colSpan={11} className="px-2 py-1.5 text-left font-semibold">{c.category}</th>
              </tr>
              {c.lines.map((l) => (
                <tr key={l.id} className="border-t border-slate-100">
                  <td className={cell}>
                    <span className="block text-xs text-slate-500">{l.workItemName}</span>
                    {l.description}
                  </td>
                  <td className={cell}>{l.materialName ?? <span className="text-red-700">none</span>}</td>
                  <td className={num}>{formatQty(milliToNumber(l.quantityMilli))} {l.unit}</td>
                  <td className={num}>{bpToPercentString(l.wastageBp)}%</td>
                  <td className={num}>{formatQty(milliToNumber(l.adjustedQuantityMilli))} {l.unit}</td>
                  <td className={num}>{fmt(l.unitPriceCentavos)}{l.priceSource === "manual" && <span className="text-xs text-amber-800"> (manual)</span>}</td>
                  <td className={num}>{bpToPercentString(l.escalationBp)}%</td>
                  <td className={num}>{bpToPercentString(l.markupBp)}%</td>
                  <td className={num}>{fmt(l.baseCentavos)}</td>
                  <td className={`${num} font-medium`}>{fmt(l.adjustedCentavos)}</td>
                  <td className={num}>{fmt(l.differenceCentavos)}</td>
                </tr>
              ))}
              <tr className="border-t border-slate-300 font-semibold">
                <td colSpan={8} className={`${cell} text-right`}>{c.category} subtotal</td>
                <td className={num}>{fmt(c.baseCentavos)}</td>
                <td className={num}>{fmt(c.adjustedCentavos)}</td>
                <td className={num}>{fmt(c.differenceCentavos)}</td>
              </tr>
            </tbody>
          ))}
          <tfoot className="font-semibold">
            <tr className="border-t-2 border-slate-400">
              <td colSpan={8} className={`${cell} text-right`}>Subtotal</td>
              <td className={num}>{fmt(totals.baseCentavos)}</td>
              <td className={num}>{fmt(totals.adjustedCentavos)}</td>
              <td className={num}>{fmt(totals.differenceCentavos)}</td>
            </tr>
            <tr>
              <td colSpan={9} className={`${cell} text-right font-normal`}>Contingency ({bpToPercentString(totals.contingencyBp)}% of adjusted subtotal)</td>
              <td className={num}>{fmt(totals.contingencyCentavos)}</td>
              <td />
            </tr>
            <tr className="text-base">
              <td colSpan={9} className={`${cell} text-right`}>Grand total</td>
              <td className={num}>{fmt(totals.grandTotalCentavos)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
}
