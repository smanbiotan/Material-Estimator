import Link from "next/link";
import { prisma } from "@/server/db";
import { createSupplier, deleteSupplier, updateSupplier } from "@/server/price-actions";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SampleBadge } from "@/components/SampleNotice";
import { btn, btnDanger, card, input, label } from "@/components/ui";

export const metadata = { title: "Suppliers" };

function SupplierFields({ s }: { s?: { name: string; contact: string | null; address: string | null; notes: string | null } }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label className={label}>Name</label>
        <input name="name" required defaultValue={s?.name} className={input} />
      </div>
      <div>
        <label className={label}>Contact</label>
        <input name="contact" defaultValue={s?.contact ?? ""} className={input} />
      </div>
      <div>
        <label className={label}>Address</label>
        <input name="address" defaultValue={s?.address ?? ""} className={input} />
      </div>
      <div>
        <label className={label}>Notes</label>
        <input name="notes" defaultValue={s?.notes ?? ""} className={input} />
      </div>
    </div>
  );
}

export default async function SuppliersPage() {
  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { prices: true } } },
  });

  return (
    <div className="space-y-4">
      <Link href="/prices" className="text-sm text-amber-800 hover:underline">← Price list</Link>
      <h1 className="text-2xl font-bold">Suppliers</h1>

      <details className={card}>
        <summary className="cursor-pointer font-semibold">+ Add supplier</summary>
        <ActionForm action={createSupplier} resetOnSuccess className="mt-3 space-y-3">
          <SupplierFields />
          <button className={btn}>Save supplier</button>
        </ActionForm>
      </details>

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {suppliers.map((s) => (
          <li key={s.id} className={card}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{s.name} {s.isSample && <SampleBadge />}</p>
                <p className="text-sm text-slate-600">{[s.contact, s.address].filter(Boolean).join(" · ") || "No contact details"}</p>
                <p className="text-xs text-slate-500">{s._count.prices} price record(s)</p>
              </div>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-amber-800">Edit</summary>
              <ActionForm action={updateSupplier} className="mt-2 space-y-3">
                <input type="hidden" name="id" value={s.id} />
                <SupplierFields s={s} />
                <button className={btn}>Save</button>
              </ActionForm>
              <form action={deleteSupplier} className="mt-3">
                <input type="hidden" name="id" value={s.id} />
                <ConfirmButton className={btnDanger} message={`Delete supplier "${s.name}"? Its ${s._count.prices} price record(s) are kept but will show no supplier.`}>
                  Delete supplier
                </ConfirmButton>
              </form>
            </details>
          </li>
        ))}
      </ul>
      {suppliers.length === 0 && <p className="text-sm text-slate-600">No suppliers yet.</p>}
    </div>
  );
}
