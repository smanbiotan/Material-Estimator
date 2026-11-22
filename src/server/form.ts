// FormData parsing helpers shared by server actions.
import { percentToBp, toCentavos } from "../lib/money.ts";

export type ActionState = { error?: string; message?: string } | null;

export class FormError extends Error {}

export function str(fd: FormData, key: string, { required = false, max = 200 } = {}): string {
  const v = String(fd.get(key) ?? "").trim();
  if (required && v === "") throw new FormError(`${key} is required`);
  if (v.length > max) throw new FormError(`${key} is too long`);
  return v;
}

export function optStr(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  return v === "" ? null : v;
}

export function int(fd: FormData, key: string): number {
  const n = Number(fd.get(key));
  if (!Number.isSafeInteger(n)) throw new FormError(`${key} is invalid`);
  return n;
}

export function optInt(fd: FormData, key: string): number | null {
  const raw = String(fd.get(key) ?? "").trim();
  if (raw === "") return null;
  return int(fd, key);
}

export function money(fd: FormData, key: string, label: string): number {
  const c = toCentavos(String(fd.get(key) ?? ""));
  if (c === null) throw new FormError(`${label}: enter an amount like 245.50`);
  if (c < 0) throw new FormError(`${label} cannot be negative`);
  return c;
}

export function optMoney(fd: FormData, key: string, label: string): number | null {
  const raw = String(fd.get(key) ?? "").trim();
  return raw === "" ? null : money(fd, key, label);
}

/** Percent input → basis points. Blank → null. */
export function optPercent(fd: FormData, key: string, label: string, { min = -99.99, max = 1000 } = {}): number | null {
  const raw = String(fd.get(key) ?? "").trim();
  if (raw === "") return null;
  const bp = percentToBp(raw);
  if (bp === null) throw new FormError(`${label}: enter a percentage like 5 or 2.5`);
  if (bp < min * 100 || bp > max * 100) throw new FormError(`${label} must be between ${min}% and ${max}%`);
  return bp;
}

export function percent(fd: FormData, key: string, label: string, opts?: { min?: number; max?: number }): number {
  const bp = optPercent(fd, key, label, opts);
  if (bp === null) throw new FormError(`${label} is required`);
  return bp;
}

export function date(fd: FormData, key: string, label: string): Date {
  const raw = str(fd, key, { required: true });
  const d = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new FormError(`${label} is not a valid date`);
  return d;
}

/** Wrap an action so validation errors come back as state instead of crashing the page. */
export async function handle(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    const message = await fn();
    return { message: message ?? "Saved" };
  } catch (e) {
    if (e instanceof FormError) return { error: e.message };
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("Unique constraint")) return { error: "That code is already used by another material." };
    console.error(e);
    return { error: "Something went wrong. Please check the values and try again." };
  }
}
