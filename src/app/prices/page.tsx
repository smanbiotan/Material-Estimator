import Link from "next/link";
import { prisma } from "@/server/db";
import { getSettings } from "@/server/settings";
import { createMaterial } from "@/server/price-actions";
import { latestEffectivePrice, toDateInput } from "@/lib/prices";
import { bpToPercentString, formatMoney } from "@/lib/money";
import { ActionForm } from "@/components/ActionForm";
import { MaterialFields, MATERIAL_CATEGORIES } from "@/components/MaterialFields";
import { SampleBadge } from "@/components/SampleNotice";
import { btn, card, input, label, td, th } from "@/components/ui";

export const metadata = { title: "Price list" };

export default async function PricesPage() {
  const [materials, suppliers, settings] = await Promise.all([
    prisma.material.findMany({
      include: { prices: { include: { supplier: true } } },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
  ]);
  const fmt = (c: number) => formatMoney(c, settings.currency, settings.locale);
  const rows = materials.map((m) => ({ m, latest: latestEffectivePrice(m.prices) }));
  const catLabel = (c: string) => MATERIAL_CATEGORIES.find((x) => x.value === c)?.label ?? c;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-bold">Price list</h1>
        <Link href="/suppliers" className="text-sm font-medium text-orange-600 hover:underline">Suppliers →</Link>
      </div>

      <details className={card}>
        <summary className="cursor-pointer font-semibold">+ Add material</summary>
        <ActionForm action={createMaterial} className="mt-3 space-y-3">
          <MaterialFields />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={label} htmlFor="price">Unit price ({settings.currency})</label>
              <input id="price" name="price" inputMode="decimal" required className={input} placeholder="245.00" />
            </div>
            <div>
              <label className={label} htmlFor="effectiveDate">Effective date</label>
              <input id="effectiveDate" name="effectiveDate" type="date" required defaultValue={toDateInput(new Date())} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="supplierId">Supplier</label>
              <select id="supplierId" name="supplierId" className={input} defaultValue="">
                <option value="">— none —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="note">Note</label>
              <input id="note" name="note" className={input} placeholder="Quotation no., etc." />
            </div>
          </div>
          <button className={btn}>Save material</button>
        </ActionForm>
      </details>

      {/* Phone: cards */}
      <ul className="space-y-2 md:hidden">
        {rows.map(({ m, latest }) => (
          <li key={m.id}>
            <Link href={`/prices/${m.id}`} className={`${card} block hover:border-amber-400`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs text-slate-500">{m.code} · {catLabel(m.category)} · per {m.unit}</p>
                </div>
                <p className="text-right font-semibold tabular-nums">{latest ? fmt(latest.unitPriceCentavos) : "—"}</p>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {latest ? `Effective ${toDateInput(latest.effectiveDate)} · ${latest.supplier?.name ?? "no supplier"}` : "No effective price"}
                {" · "}Wastage {bpToPercentString(m.defaultWastageBp)}% {m.isSample && <SampleBadge />}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      {/* Desktop: table */}
      <div className={`${card} hidden overflow-x-auto p-0 md:block`}>
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Material</th>
              <th className={th}>Category</th>
              <th className={th}>Unit</th>
              <th className={`${th} text-right`}>Latest price</th>
              <th className={th}>Effective</th>
              <th className={th}>Supplier</th>
              <th className={`${th} text-right`}>Wastage</th>
              <th className={`${th} text-right`}>History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ m, latest }) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className={td}>
                  <Link href={`/prices/${m.id}`} className="font-medium text-amber-800 hover:underline">{m.name}</Link>
                  <div className="text-xs text-slate-500">{m.code} {m.isSample && <SampleBadge />}</div>
                </td>
                <td className={td}>{catLabel(m.category)}</td>
                <td className={td}>{m.unit}</td>
                <td className={`${td} text-right font-semibold tabular-nums`}>{latest ? fmt(latest.unitPriceCentavos) : "—"}</td>
                <td className={td}>{latest ? toDateInput(latest.effectiveDate) : "—"}</td>
                <td className={td}>{latest?.supplier?.name ?? "—"}</td>
                <td className={`${td} text-right tabular-nums`}>{bpToPercentString(m.defaultWastageBp)}%</td>
                <td className={`${td} text-right tabular-nums`}>{m.prices.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="text-sm text-slate-600">No materials yet.</p>}
    </div>
  );
}
