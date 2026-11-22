import { input, label } from "./ui";
import { bpToPercentString } from "@/lib/money";

export const MATERIAL_CATEGORIES = [
  { value: "concrete", label: "Concrete" },
  { value: "rebar", label: "Rebar" },
  { value: "masonry", label: "Masonry" },
  { value: "tiles", label: "Tiles" },
  { value: "paint", label: "Paint" },
  { value: "roofing", label: "Roofing" },
  { value: "ceiling", label: "Ceiling" },
  { value: "other", label: "Other" },
];

export interface MaterialValues {
  code: string;
  name: string;
  unit: string;
  category: string;
  countable: boolean;
  defaultWastageBp: number;
}

/** Shared inputs for creating / editing a material. */
export function MaterialFields({ m }: { m?: MaterialValues }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="sm:col-span-2">
        <label className={label} htmlFor="name">Name</label>
        <input id="name" name="name" required defaultValue={m?.name} className={input} placeholder="Portland cement, 40 kg bag" />
      </div>
      <div>
        <label className={label} htmlFor="code">Code</label>
        <input id="code" name="code" required defaultValue={m?.code} className={input} placeholder="cement-40kg" />
      </div>
      <div>
        <label className={label} htmlFor="unit">Unit</label>
        <input id="unit" name="unit" required defaultValue={m?.unit} className={input} placeholder="bag, m³, pc, L" />
      </div>
      <div>
        <label className={label} htmlFor="category">Category</label>
        <select id="category" name="category" defaultValue={m?.category ?? "other"} className={input}>
          {MATERIAL_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="defaultWastage">Default wastage %</label>
        <input id="defaultWastage" name="defaultWastage" inputMode="decimal" required defaultValue={m ? bpToPercentString(m.defaultWastageBp) : "5"} className={input} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-3">
        <input type="checkbox" name="countable" defaultChecked={m?.countable ?? false} className="h-4 w-4" />
        Sold in whole units (bags, pieces) — adjusted quantity is rounded up
      </label>
    </div>
  );
}
