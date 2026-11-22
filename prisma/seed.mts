// Seed script — run with `npm run db:seed` (Node ≥ 22.18 runs TypeScript directly).
// Flags: --if-empty (seed only a brand-new database), --add-missing (insert missing sample rows, delete nothing).
// Everything seeded here is SAMPLE DATA – not current market prices.

import prismaPkg from "@prisma/client";
import { DEFAULT_WASTAGE_BP, FORMULA_DEFAULTS, defaultsMap } from "../src/lib/defaults.ts";
import { SAMPLE_LABEL, SAMPLE_MATERIALS, SAMPLE_PROJECT, SAMPLE_SUPPLIERS } from "../src/lib/sample-data.ts";
import { takeoff, type WorkItemType } from "../src/lib/formulas/takeoff.ts";

const { PrismaClient } = prismaPkg;
const prisma = new PrismaClient();

function monthsAgo(n: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d;
}

/** --add-missing: insert sample materials and formula defaults that are not in the database yet. Deletes nothing. */
async function addMissing() {
  const suppliers: { id: number }[] = [];
  for (const s of SAMPLE_SUPPLIERS) {
    const found = await prisma.supplier.findFirst({ where: { name: s.name } });
    suppliers.push(found ?? (await prisma.supplier.create({ data: { ...s, isSample: true } })));
  }
  let added = 0;
  for (const m of SAMPLE_MATERIALS) {
    if (await prisma.material.findUnique({ where: { code: m.code } })) continue;
    await prisma.material.create({
      data: {
        code: m.code, name: m.name, unit: m.unit, category: m.category, countable: m.countable,
        defaultWastageBp: DEFAULT_WASTAGE_BP[m.category] ?? 500, isSample: true,
        prices: { create: m.prices.map((p) => ({ supplierId: suppliers[p.supplier].id, unitPriceCentavos: p.centavos, effectiveDate: monthsAgo(p.monthsAgo), note: SAMPLE_LABEL, isSample: true })) },
      },
    });
    added++;
  }
  let defaultsAdded = 0;
  for (const [i, f] of FORMULA_DEFAULTS.entries()) {
    if (await prisma.formulaDefault.findUnique({ where: { key: f.key } })) continue;
    await prisma.formulaDefault.create({ data: { ...f, sortOrder: i } });
    defaultsAdded++;
  }
  console.log(`Added ${added} sample material(s) and ${defaultsAdded} formula default(s). Nothing was deleted.`);
}

async function main() {
  if (process.argv.includes("--add-missing")) return addMissing();
  if (process.argv.includes("--if-empty")) {
    const existing = await prisma.material.count();
    if (existing > 0) {
      console.log(`Database already has ${existing} material(s); skipping sample seed.`);
      return;
    }
  }
  // Clear existing data (children first).
  await prisma.lineItem.deleteMany();
  await prisma.workItem.deleteMany();
  await prisma.project.deleteMany();
  await prisma.priceHistory.deleteMany();
  await prisma.material.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.formulaDefault.deleteMany();
  await prisma.setting.deleteMany();

  await prisma.setting.create({ data: { id: 1, currency: "PHP", locale: "en-PH" } });

  await prisma.formulaDefault.createMany({
    data: FORMULA_DEFAULTS.map((f, i) => ({ ...f, sortOrder: i })),
  });

  const suppliers: { id: number }[] = [];
  for (const s of SAMPLE_SUPPLIERS) {
    suppliers.push(await prisma.supplier.create({ data: { ...s, isSample: true } }));
  }

  const materialByCode = new Map<string, { id: number }>();
  for (const m of SAMPLE_MATERIALS) {
    const created = await prisma.material.create({
      data: {
        code: m.code,
        name: m.name,
        unit: m.unit,
        category: m.category,
        countable: m.countable,
        defaultWastageBp: DEFAULT_WASTAGE_BP[m.category] ?? 500,
        isSample: true,
        prices: {
          create: m.prices.map((p) => ({
            supplierId: suppliers[p.supplier].id,
            unitPriceCentavos: p.centavos,
            effectiveDate: monthsAgo(p.monthsAgo),
            note: SAMPLE_LABEL,
            isSample: true,
          })),
        },
      },
    });
    materialByCode.set(m.code, created);
  }

  const defaults = defaultsMap();
  const project = await prisma.project.create({
    data: {
      name: SAMPLE_PROJECT.name,
      location: SAMPLE_PROJECT.location,
      description: SAMPLE_PROJECT.description,
      globalWastageBp: SAMPLE_PROJECT.globalWastageBp,
      globalMarkupBp: SAMPLE_PROJECT.globalMarkupBp,
      globalEscalationBp: SAMPLE_PROJECT.globalEscalationBp,
      contingencyBp: SAMPLE_PROJECT.contingencyBp,
      isSample: true,
    },
  });

  let order = 0;
  for (const wi of SAMPLE_PROJECT.workItems) {
    const result = takeoff(wi.type as WorkItemType, wi.params, defaults);
    await prisma.workItem.create({
      data: {
        projectId: project.id,
        type: wi.type,
        name: wi.name,
        category: wi.category,
        params: JSON.stringify(wi.params),
        sortOrder: order++,
        lineItems: {
          create: result.lines.map((l) => ({
            role: l.role,
            description: l.description,
            unit: l.unit,
            quantityMilli: l.quantityMilli,
            materialId: materialByCode.get(l.defaultMaterialCode)?.id ?? null,
          })),
        },
      },
    });
  }

  const counts = {
    materials: await prisma.material.count(),
    prices: await prisma.priceHistory.count(),
    suppliers: await prisma.supplier.count(),
    workItems: await prisma.workItem.count(),
    lineItems: await prisma.lineItem.count(),
  };
  console.log("Seeded:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
