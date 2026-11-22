import { prisma } from "./db.ts";
import { defaultsMap, type Defaults } from "../lib/defaults.ts";

export interface AppSettings {
  currency: string;
  locale: string;
}

export async function getSettings(): Promise<AppSettings> {
  const s = await prisma.setting.findUnique({ where: { id: 1 } });
  return { currency: s?.currency ?? "PHP", locale: s?.locale ?? "en-PH" };
}

export async function getFormulaDefaults(): Promise<Defaults> {
  const rows = await prisma.formulaDefault.findMany();
  return defaultsMap(rows);
}
