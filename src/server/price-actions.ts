"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "./db.ts";
import { FormError, handle, int, money, optInt, optStr, percent, str, date, type ActionState } from "./form.ts";

const CATEGORIES = ["concrete", "rebar", "masonry", "tiles", "paint", "roofing", "ceiling", "other"];

function category(fd: FormData): string {
  const c = str(fd, "category", { required: true });
  if (!CATEGORIES.includes(c)) throw new FormError("Unknown category");
  return c;
}

function materialFields(fd: FormData) {
  const code = str(fd, "code", { required: true, max: 60 }).toLowerCase();
  if (!/^[a-z0-9][a-z0-9.\-/]*$/.test(code)) throw new FormError("Code: use lowercase letters, numbers, - . /");
  return {
    code,
    name: str(fd, "name", { required: true }),
    unit: str(fd, "unit", { required: true, max: 20 }),
    category: category(fd),
    countable: fd.get("countable") === "on",
    defaultWastageBp: percent(fd, "defaultWastage", "Default wastage", { min: 0, max: 100 }),
  };
}

// ---------- Suppliers ----------

export async function createSupplier(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    await prisma.supplier.create({
      data: { name: str(fd, "name", { required: true }), contact: optStr(fd, "contact"), address: optStr(fd, "address"), notes: optStr(fd, "notes") },
    });
    revalidatePath("/suppliers");
    return "Supplier added";
  });
}

export async function updateSupplier(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    await prisma.supplier.update({
      where: { id: int(fd, "id") },
      data: { name: str(fd, "name", { required: true }), contact: optStr(fd, "contact"), address: optStr(fd, "address"), notes: optStr(fd, "notes") },
    });
    revalidatePath("/suppliers");
    revalidatePath("/prices");
    return "Supplier updated";
  });
}

export async function deleteSupplier(fd: FormData): Promise<void> {
  // Price history rows keep their price; their supplier link is set to null (schema onDelete: SetNull).
  await prisma.supplier.delete({ where: { id: int(fd, "id") } });
  revalidatePath("/suppliers");
  revalidatePath("/prices");
}

// ---------- Materials ----------

export async function createMaterial(_: ActionState, fd: FormData): Promise<ActionState> {
  let newId = 0;
  const state = await handle(async () => {
    const fields = materialFields(fd);
    const price = money(fd, "price", "Unit price");
    const material = await prisma.material.create({
      data: {
        ...fields,
        prices: {
          create: { unitPriceCentavos: price, effectiveDate: date(fd, "effectiveDate", "Effective date"), supplierId: optInt(fd, "supplierId"), note: optStr(fd, "note") },
        },
      },
    });
    newId = material.id;
    revalidatePath("/prices");
  });
  if (newId) redirect(`/prices/${newId}`);
  return state;
}

export async function updateMaterial(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    const id = int(fd, "id");
    await prisma.material.update({ where: { id }, data: materialFields(fd) });
    revalidatePath("/prices");
    revalidatePath(`/prices/${id}`);
    return "Material updated";
  });
}

export async function deleteMaterial(fd: FormData): Promise<void> {
  // Line items that used this material keep their quantity; their material link becomes empty.
  await prisma.material.delete({ where: { id: int(fd, "id") } });
  revalidatePath("/prices");
  redirect("/prices");
}

/** Append a new price row. Existing rows are never changed (price history). */
export async function addPrice(_: ActionState, fd: FormData): Promise<ActionState> {
  return handle(async () => {
    const materialId = int(fd, "materialId");
    await prisma.priceHistory.create({
      data: {
        materialId,
        unitPriceCentavos: money(fd, "price", "Unit price"),
        effectiveDate: date(fd, "effectiveDate", "Effective date"),
        supplierId: optInt(fd, "supplierId"),
        note: optStr(fd, "note"),
      },
    });
    revalidatePath(`/prices/${materialId}`);
    revalidatePath("/prices");
    return "New price added to history";
  });
}
