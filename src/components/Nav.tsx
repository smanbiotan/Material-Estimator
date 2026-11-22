"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { WORK_ITEM_META, WORK_ITEM_TYPES } from "@/lib/formulas/takeoff";

const LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/prices", label: "Prices" },
  { href: "/settings", label: "Settings" },
];

/** Top menu: Home · Calculators ▾ · Projects · Prices · Settings. The active item is highlighted in orange. */
export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close the dropdown on navigation, outside click and Escape.
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? path === "/" : path.startsWith(href) || (href === "/prices" && path.startsWith("/suppliers"));
  const item = (active: boolean) =>
    `whitespace-nowrap rounded-md px-2.5 py-2 text-[15px] font-medium transition-colors ${active ? "text-orange-600" : "text-slate-700 hover:text-slate-950"}`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
      {/* Phone: logo, then the menu centered below. md+: logo left, menu centered in the bar (3-column grid). */}
      <div ref={ref} className="relative mx-auto flex max-w-7xl flex-col items-center gap-1 px-4 py-2 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-4">
        <Link href="/" className="flex items-center gap-2 py-1 font-bold text-slate-900 md:justify-self-start">
          <img src="/icons/icon-192.png" alt="" className="h-7 w-7 rounded" />
          Material Estimator
        </Link>
        <nav className="flex max-w-full items-center justify-center gap-0.5 overflow-x-auto md:overflow-visible">
          <Link href="/" className={item(isActive("/"))}>Home</Link>
          <button
            type="button"
            aria-expanded={open}
            aria-haspopup="true"
            onClick={() => setOpen((o) => !o)}
            className={`${item(isActive("/calculators"))} inline-flex items-center gap-1`}
          >
            Calculators
            <svg aria-hidden viewBox="0 0 20 20" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="currentColor">
              <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
            </svg>
          </button>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={item(isActive(l.href))}>
              {l.label}
            </Link>
          ))}
        </nav>

        {open && (
          <div className="absolute inset-x-2 top-full mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl md:inset-x-auto md:left-1/2 md:w-[560px] md:-translate-x-1/2">
            <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
              {WORK_ITEM_TYPES.map((t) => (
                <li key={t}>
                  <Link href={`/calculators/${t}`} className="flex items-center gap-2 rounded-lg p-1.5 text-sm text-slate-700 hover:bg-amber-50 hover:text-slate-950">
                    <img src={`/calc/${t}.svg`} alt="" className="h-8 w-12 shrink-0 rounded object-cover" />
                    <span className="leading-tight">{WORK_ITEM_META[t].label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/calculators" className="mt-1 block rounded-lg px-2 py-1.5 text-center text-sm font-medium text-orange-600 hover:bg-orange-50">
              All calculators →
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
