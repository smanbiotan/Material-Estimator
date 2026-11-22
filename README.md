# Material Cost Estimator (Capstone MVP)

A web app, installable as a PWA, that replaces the manual spreadsheets construction companies use to estimate material costs. It covers:

1. **Quantity takeoff**: enter dimensions per work item and get material quantities.
2. **Price adjustments**: wastage, escalation and markup per project, overridable per line. Totals update instantly.
3. **Supplier price list**: materials, suppliers and an append-only price history.
4. **Budget report**: bill of materials by work category with contingency.
5. **Finalize & download**: lock a project's quantities and prices, then download the bill of materials as PDF or CSV.

The landing page (`/`) has an auto-sliding image slideshow and calculator cards. There are 16 quick calculators at `/calculators`; each shows live quantities and an estimated cost and can be added to a project. Projects live at `/projects`.

> **Sample data – not current market prices.** The seeded suppliers ("Sample Supplier A/B") are fictional and every seeded price is illustrative only.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 6 + PostgreSQL · Vitest 4.

---

## Deploy to Vercel

1. **Import the repository:** on [vercel.com](https://vercel.com), choose *Add New → Project* and pick this GitHub repository. Keep the default *Next.js* settings.
2. **Add a database:** in the Vercel project, open *Storage → Create Database → Neon (Postgres)* and connect it to the project. Neon's free plan is enough. This sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) automatically.
   - If you use another Postgres host, add those two variables yourself under *Settings → Environment Variables*.
3. **Deploy.** The `vercel-build` script runs:
   ```
   prisma generate → prisma migrate deploy → seed sample data (only if the database is empty) → next build
   ```
   Redeploys never overwrite your data.

> **No sign-in.** The app has no authentication (out of scope for this MVP), so anyone with the link can edit data. To keep a deployment private, turn on Vercel's *Deployment Protection*.

## Local setup (Windows PowerShell, macOS or Linux)

Requires **Node.js 22.18+** (24 recommended). The seed script is TypeScript, which Node runs directly. You need a Postgres database; the easiest is the same free Neon database, or a separate Neon branch for development.

```powershell
npm install                 # also runs `prisma generate`
copy .env.example .env      # then paste your two connection strings (or: vercel env pull .env)
npm run setup               # applies migrations; seeds sample data if the database is empty
npm run dev                 # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve (the PWA service worker is active only here) |
| `npm test` | Unit tests (Vitest), no database needed |
| `npm run db:migrate` | Applies database migrations (`prisma migrate deploy`) |
| `npm run db:seed` | **Clears all data** and re-inserts the sample data |
| `npm run db:add-samples` | Adds any missing sample materials and formula defaults. Deletes nothing. |
| `npm run db:reset` | Drops the database, re-applies migrations and seeds (development only) |

Don't run `npm run build` while `npm run dev` is running. On Windows the two clash over the `.next` folder.

If `npm install` reports that `prisma`/`@prisma/engines` install scripts were blocked (npm 11), run
`npm install-scripts approve @prisma/client @prisma/engines prisma` and then `npm rebuild`.

**Install as an app:** run `npm run build`, then `npm start`, open the site in Chrome or Edge (desktop or Android) and choose *Install app* / *Add to Home screen*. Pages you have already opened stay viewable offline. Editing needs the server.

---

## How the numbers are calculated

### Units (no floats for money)

| Value | Stored as | Example |
|---|---|---|
| Money | integer **centavos** | ₱245.50 → `24550` |
| Percentages | integer **basis points** | 5% → `500` |
| Quantities | integer **thousandths** of a unit | 21.6 bags → `21600` |

Line costs are computed exactly with `BigInt`. Each line is rounded **once**, half-up, to whole centavos. Category subtotals and the project total are integer sums of those line amounts, so they always reconcile to the centavo. Contingency is rounded once.

### Adjustment order (per line), `src/lib/engine.ts`

```
adjusted_qty  = qty × (1 + wastage%)       → rounded UP to whole units for countable materials (bags, pcs)
base_cost     = qty × unit_price
adjusted_cost = adjusted_qty × unit_price × (1 + escalation%) × (1 + markup%)
difference    = adjusted_cost − base_cost
contingency   = adjusted subtotal × contingency%
grand total   = adjusted subtotal + contingency
```

Precedence:
- **Wastage:** line value, then project value, then the material's default wastage.
- **Markup and escalation:** line value, then project value.
- **Unit price:** manual override, then the latest effective price from the price list, i.e. the newest row whose effective date is on or before today.

### Formula reference, `src/lib/formulas/`

| Work item | Formula |
|---|---|
| Slab / footing | V = L × W × T × count |
| Beam | V = L × W × D × count |
| Column | V = W × D × H × count |
| Concrete materials | cement bags = V × factor[class]; sand = V × 0.5; gravel = V × 1.0 |
| Rebar | kg = length × d² ÷ 162; pieces = ceil(length ÷ commercial bar length) |
| CHB wall (4") | net area = L × H − openings; blocks = area × 12.5; mortar cement = area × 0.522 bags; mortar sand = area × 0.0435 m³; vertical bars = floor(L ÷ 0.80) + 1, each H long; horizontal rows = floor(floor(H ÷ 0.20) ÷ 3), each L long; pieces = ceil(total rebar length ÷ bar length) |
| Floor tiles | pieces = ceil(area ÷ (tile L cm × tile W cm ÷ 10,000)) |
| Paint | liters = area ÷ coverage × coats |
| Concrete wall | V = L × H × T × count |
| Concrete stairs | V = steps × (tread × riser ÷ 2) × width + steps × √(tread² + riser²) × waist × width |
| Plastering | V = (area − openings) × thickness ÷ 1000; cement = V × 12 bags; sand = V × 1.0 m³ |
| Floor screed | V = area × thickness ÷ 1000; cement = V × 12 bags; sand = V × 1.0 m³ |
| Roofing sheets | roof area = plan area ÷ cos(pitch); sheets = ceil(roof area ÷ (0.70 m × sheet length)) |
| Ceiling boards | boards = ceil(area ÷ (board length × board width)) |
| Wall tiles | pieces = ceil((area − openings) ÷ tile area) |
| Gravel fill | V = area × thickness |

### Formula defaults (to be confirmed by the adviser)

These are seeded into the `FormulaDefault` table and can be edited on **Settings**.

| Default | Value |
|---|---|
| Concrete per m³, 40 kg bags (cement / sand / gravel) | Class AA 12.0 / 0.5 / 1.0 · A 9.0 / 0.5 / 1.0 · B 7.5 / 0.5 / 1.0 · C 6.0 / 0.5 / 1.0 |
| Rebar unit weight | d² ÷ 162 kg/m |
| Commercial rebar lengths | 6.0, 7.5, 9.0, 12.0 m |
| CHB blocks | 12.5 per m² |
| 4" CHB mortar | 0.522 bags cement + 0.0435 m³ sand per m² |
| CHB reinforcement | vertical every 0.80 m, horizontal every 3 courses |
| Paint coverage | 9 m² per liter per coat |
| Default wastage | concrete materials 5%, rebar 5%, CHB 5%, tiles 10%, paint 10% |
| Class B mortar (plaster, screed) | 12 bags cement + 1.0 m³ sand per m³ of mortar |
| Roofing sheet effective cover width | 0.70 m; sheet lengths 2.44, 3.05, 3.66 m |

### Other assumptions

- **Roofing sheets and ceiling boards get 5% default wastage.** No value was specified for these, so I assumed 5%. You can edit it per material on the price list.
- **Roofing end laps aren't deducted** from the sheet length.
- **Some form fields come pre-filled** for convenience: plaster 16 mm, screed 25 mm, gravel 0.10 m, stairs riser/tread/waist 0.175/0.25/0.15 m, board 1.22 × 2.44 m, roof pitch 20°. These are starting values in the form, not formula defaults.

- **CHB course height is 0.20 m.** It is derived from the 12.5 blocks/m² default, which implies a 0.40 × 0.20 m block face.
- **CHB rebar is not reduced for openings**, and no lap length is added (conservative).
- **Rebar "total length" is what the estimator enters.** It must already include laps and hooks. Cutting optimisation between bars is not modelled.
- **Wastage is never applied inside the formulas.** Tiles and every other item get wastage only from the adjustment engine, so it cannot be counted twice.
- **The paint form starts at 2 coats.** That is a pre-filled form value, not a formula default.
- **Changing the currency only changes display formatting.** Amounts are stored as minor units with 2 decimals and are not converted.
- **Edited formula defaults apply to work items when they are next saved.** Existing quantities are not silently recalculated.

---

## Project structure

```
prisma/schema.prisma        data model (Project.finalizedAt = finalize lock) (Project, WorkItem, Material, Supplier, PriceHistory, LineItem, Setting, FormulaDefault)
prisma/seed.mts             sample data seed
src/lib/                    PURE logic, no React or Prisma (unit tested)
  formulas/                 takeoff formulas + takeoff() dispatcher
  engine.ts                 adjustment engine and totals
  money.ts                  centavos / basis points helpers
  prices.ts                 latest-effective-price lookup
  csv.ts                    CSV export builder
  project-model.ts          shared data shapes for editor, report, CSV
src/server/                 Prisma access and server actions
src/components/             React components (ProjectEditor = live recalculation)
src/app/                    pages: / (landing) · /projects · /projects/[id] · /projects/[id]/report (+ /csv, /pdf) · /prices · /suppliers · /settings
public/sw.js, src/app/manifest.ts, public/icons/   PWA
```

## Finalize and exports

- **Finalize materials** on a project page locks it: every input is disabled and the server refuses edits.
- **Prices freeze when you finalize.** A finalized project uses the price list as it was at that moment: only price rows that already existed and were effective by then count. New prices added later don't change a finalized bill of materials.
- **Unlock** makes the project editable again. Lines that use the price list then follow today's prices.
- **Downloads appear only after finalizing**, on both the project page and the report page:
  - **Download PDF:** a real `.pdf` file, A4 landscape, created by a small built-in generator (`src/lib/pdf.ts`, no library). It uses the standard PDF fonts, so amounts show as "PHP 1,234.56" (those fonts have no ₱ sign).
  - **Download CSV:** plain decimal amounts for Excel.
  - **Same numbers everywhere:** both files are built from the same computed totals as the screen.
- **Before finalizing, the download links return HTTP 409** ("Finalize the materials first").
- **Printing still works:** Ctrl+P on the report page uses the print stylesheet.

## Landing slideshow images

The slides in `public/slides/` are original SVG illustrations. To use photos instead, replace the files, or change the `SLIDES` list in `src/app/page.tsx`.
