import { prisma } from "@/server/db";
import { getSettings } from "@/server/settings";
import { updateCurrency, updateFormulaDefaults } from "@/server/settings-actions";
import { ActionForm } from "@/components/ActionForm";
import { btn, card, input, label } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [settings, defaults] = await Promise.all([getSettings(), prisma.formulaDefault.findMany({ orderBy: { sortOrder: "asc" } })]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className={card}>
        <h2 className="mb-3 font-semibold">Currency</h2>
        <ActionForm action={updateCurrency} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
          <div>
            <label className={label} htmlFor="currency">Currency code (ISO 4217)</label>
            <input id="currency" name="currency" required maxLength={3} defaultValue={settings.currency} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="locale">Number format locale</label>
            <input id="locale" name="locale" required defaultValue={settings.locale} className={input} />
          </div>
          <button className={btn}>Save currency</button>
        </ActionForm>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Formula defaults</h2>
        <p className="mb-3 text-sm text-amber-800">Proposed values — confirm with your adviser.</p>
        <ActionForm action={updateFormulaDefaults} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {defaults.map((d) => (
              <div key={d.key}>
                <label className={label} htmlFor={d.key}>
                  {d.description} <span className="font-normal text-slate-500">({d.unit})</span>
                </label>
                <input id={d.key} name={d.key} inputMode="decimal" required defaultValue={String(d.value)} className={input} />
              </div>
            ))}
          </div>
          <button className={btn}>Save formula defaults</button>
        </ActionForm>
      </section>
    </div>
  );
}
