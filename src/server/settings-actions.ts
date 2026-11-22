"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "./db.ts";
import { FormError, handle, str, type ActionState } from "./form.ts";

export async function updateCurrency(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    const currency = str(fd, "currency", { required: true, max: 3 }).toUpperCase();
    const locale = str(fd, "locale", { required: true, max: 20 });
    try {
      // Validates both the ISO currency code and the locale tag.
      new Intl.NumberFormat(locale, { style: "currency", currency }).format(1);
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error();
    } catch {
      throw new FormError("Unknown currency code or locale (e.g. PHP and en-PH)");
    }
    await prisma.setting.upsert({ where: { id: 1 }, update: { currency, locale }, create: { id: 1, currency, locale } });
    revalidatePath("/", "layout");
    return `Currency set to ${currency}. Amounts are stored as minor units (2 decimals); changing the currency does not convert existing prices.`;
  });
}

export async function updateFormulaDefaults(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    const rows = await prisma.formulaDefault.findMany();
    const updates: { key: string; value: number }[] = [];
    for (const r of rows) {
      const raw = String(fd.get(r.key) ?? "").trim();
      const value = Number(raw);
      if (raw === "" || !Number.isFinite(value) || value < 0) throw new FormError(`${r.description}: enter a number ≥ 0`);
      if ((r.key === "rebar.weightDivisor" || r.key.endsWith("SpacingM") || r.key.endsWith("EveryCourses") || r.key === "paint.coverageM2PerL") && value === 0) {
        throw new FormError(`${r.description} cannot be 0`);
      }
      if (value !== r.value) updates.push({ key: r.key, value });
    }
    await prisma.$transaction(updates.map((u) => prisma.formulaDefault.update({ where: { key: u.key }, data: { value: u.value } })));
    revalidatePath("/", "layout");
    return updates.length
      ? `${updates.length} value(s) saved. Existing work items keep their quantities until you open and save them again.`
      : "No changes";
  });
}
