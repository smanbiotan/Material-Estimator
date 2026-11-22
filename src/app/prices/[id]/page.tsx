import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { getSettings } from "@/server/settings";
import { addPrice, deleteMaterial, updateMaterial } from "@/server/price-actions";
import { latestEffectivePrice, toDateInput } from "@/lib/prices";
import { formatMoney } from "@/lib/money";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { MaterialFields } from "@/components/MaterialFields";
import { SampleBadge } from "@/components/SampleNotice";
import { btn, btnDanger, card, input, label, td, th } from "@/components/ui";

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const materialId = Number(id);
  if (!Number.isSafeInteger(materialId)) notFound();
  const [m, suppliers, settings, usage] = await Promise.all([
    prisma.material.findUnique({
      where: { id: materialId },
      include: { prices: { include: { supplier: true }, orderBy: [{ effectiveDate: "desc" }, { id: "desc" }] } },
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
    prisma.lineItem.count({ where: { materialId } }),
  ]);
  if (!m) notFound();
  const latest = latestEffectivePrice(m.prices);
  const fmt = (c: number) => formatMoney(c, settings.currency, settings.locale);
  const today = toDateInput(new Date());

  return (
    <div className="space-y-4">
      <Link href="/prices" className="text-sm text-amber-800 hover:underline">← Price list</Link>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{m.name} {m.isSample && <SampleBadge />}</h1>
          <p className="text-sm text-slate-600">
            Latest effective price: <strong className="tabular-nums">{latest ? `${fmt(latest.unitPriceCentavos)} / ${m.unit}` : "none"}</strong>
            {latest && ` since ${toDateInput(latest.effectiveDate)}`}
          </p>
        </div>
      </div>

      <section className={card}>
        <h2 className="mb-3 font-semibold">Add a new price</h2>
        <ActionForm action={addPrice} resetOnSuccess className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <input type="hidden" name="materialId" value={m.id} />
          <div>
            <label className={label} htmlFor="price">Unit price ({settings.currency})</label>
            <input id="price" name="price" inputMode="decimal" required className={input} placeholder="0.00" />
          </div>
          <div>
            <label className={label} htmlFor="effectiveDate">Effective date</label>
            <input id="effectiveDate" name="effectiveDate" type="date" required defaultValue={today} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="supplierId">Supplier</label>
            <select id="supplierId" name="supplierId" defaultValue="" className={input}>
              <option value="">— none —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="note">Note</label>
            <input id="note" name="note" className={input} />
          </div>
          <button className={btn}>Add price</button>
        </ActionForm>
      </section>

      <section className={`${card} p-0`}>
        <h2 className="px-4 pt-4 font-semibold">Price history</h2>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead className="border-y border-slate-200 bg-slate-50">
              <tr>
                <th className={th}>Effective</th>
                <th className={`${th} text-right`}>Unit price</th>
                <th className={th}>Supplier</th>
                <th className={th}>Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {m.prices.map((p) => (
                <tr key={p.id} className={p.id === latest?.id ? "bg-green-50" : undefined}>
                  <td className={td}>
                    {toDateInput(p.effectiveDate)}
                    {p.id === latest?.id && <span className="ml-1 text-xs font-medium text-green-700">current</span>}
                    {new Date(p.effectiveDate) > new Date() && <span className="ml-1 text-xs text-slate-500">future</span>}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{fmt(p.unitPriceCentavos)}</td>
                  <td className={td}>{p.supplier?.name ?? "—"}</td>
                  <td className={`${td} text-slate-600`}>{p.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="mb-3 font-semibold">Edit material</h2>
        <ActionForm action={updateMaterial} className="space-y-3">
          <input type="hidden" name="id" value={m.id} />
          <MaterialFields m={m} />
          <button className={btn}>Save changes</button>
        </ActionForm>
      </section>

      <form action={deleteMaterial} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="id" value={m.id} />
        <ConfirmButton
          className={btnDanger}
          message={`Delete "${m.name}" and its ${m.prices.length} price record(s)? ${usage} project line(s) will lose their material link. This cannot be undone.`}
        >
          Delete material
        </ConfirmButton>
        <span className="text-xs text-slate-500">Used by {usage} project line(s).</span>
      </form>
    </div>
  );
}
