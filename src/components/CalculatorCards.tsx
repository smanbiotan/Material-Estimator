import Link from "next/link";
import { WORK_ITEM_META, WORK_ITEM_TYPES } from "@/lib/formulas/takeoff";

/** Grid of calculator cards, each with its own illustration. */
export function CalculatorCards() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {WORK_ITEM_TYPES.map((t) => (
        <li key={t}>
          <Link
            href={`/calculators/${t}`}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition duration-200 hover:-translate-y-1 hover:border-amber-400 hover:shadow-lg"
          >
            <span className="block aspect-[8/5] overflow-hidden bg-amber-50">
              <img
                src={`/calc/${t}.svg`}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            </span>
            <span className="flex flex-1 flex-col gap-0.5 p-3">
              <span className="font-semibold leading-tight">{WORK_ITEM_META[t].label}</span>
              <span className="text-sm text-slate-500">{WORK_ITEM_META[t].blurb}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
