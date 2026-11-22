import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { getFormulaDefaults, getSettings } from "@/server/settings";
import { loadMaterialOptions } from "@/server/project-data";
import { WORK_ITEM_META, isWorkItemType } from "@/lib/formulas/takeoff";
import { QuickCalc } from "@/components/QuickCalc";

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  return { title: isWorkItemType(type) ? `${WORK_ITEM_META[type].label} calculator` : "Calculator" };
}

export default async function CalculatorPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!isWorkItemType(type)) notFound();
  const [defaults, materials, projects, settings] = await Promise.all([
    getFormulaDefaults(),
    loadMaterialOptions(),
    prisma.project.findMany({ where: { finalizedAt: null }, orderBy: { updatedAt: "desc" }, select: { id: true, name: true } }),
    getSettings(),
  ]);
  const meta = WORK_ITEM_META[type];

  return (
    <div className="space-y-4">
      <Link href="/calculators" className="text-sm text-amber-800 hover:underline">← All calculators</Link>
      <div className="flex items-center gap-4">
        <img src={`/calc/${type}.svg`} alt="" className="h-16 w-24 rounded-lg object-cover" />
        <div>
          <h1 className="text-2xl font-bold">{meta.label}</h1>
          <p className="text-sm text-slate-500">{meta.blurb}</p>
        </div>
      </div>
      <QuickCalc type={type} defaults={defaults} materials={materials} projects={projects} currency={settings.currency} locale={settings.locale} />
    </div>
  );
}
