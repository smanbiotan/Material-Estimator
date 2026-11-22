// Minimal PDF writer for the bill of materials (pure, no dependencies).
// Produces a PDF 1.4 file using the 14 standard fonts (Helvetica / Helvetica-Bold, WinAnsi encoding),
// so nothing has to be embedded. Amounts come from the same ProjectTotals as the screen and the CSV.

import type { LineResult, ProjectTotals } from "./engine.ts";
import { bpToPercentString, centavosToPlain, milliToNumber } from "./money.ts";
import { SAMPLE_LABEL } from "./sample-data.ts";

// ---------- Fonts ----------

// Glyph widths (1/1000 em) for ASCII 32..126, from the standard Adobe font metrics.
const HELV = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELV_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

// Non-ASCII characters we use, mapped to their WinAnsi byte and width.
const EXTRA: Record<string, { code: number; w: number }> = {
  "³": { code: 0xb3, w: 333 },
  "²": { code: 0xb2, w: 333 },
  "×": { code: 0xd7, w: 584 },
  "–": { code: 0x96, w: 556 },
  "—": { code: 0x97, w: 1000 },
  "·": { code: 0xb7, w: 278 },
  "ñ": { code: 0xf1, w: 556 },
  "Ñ": { code: 0xd1, w: 722 },
  "é": { code: 0xe9, w: 556 },
};

type Font = "F1" | "F2"; // F1 = Helvetica, F2 = Helvetica-Bold

/** Replace characters the standard fonts cannot show (e.g. ₱ → PHP, curly quotes → straight). */
export function toWinAnsiText(s: string): string {
  return s
    .replace(/₱/g, "PHP ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...");
}

export function textWidth(s: string, font: Font, size: number): number {
  const table = font === "F2" ? HELV_BOLD : HELV;
  let w = 0;
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) w += table[c - 32];
    else w += EXTRA[ch]?.w ?? 556;
  }
  return (w * size) / 1000;
}

/** Encode text as a PDF literal string body: escapes ( ) \ and writes non-ASCII as octal WinAnsi bytes. */
export function pdfString(s: string): string {
  let out = "";
  for (const ch of toWinAnsiText(s)) {
    const c = ch.charCodeAt(0);
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (c >= 32 && c <= 126) out += ch;
    else {
      const code = EXTRA[ch]?.code;
      out += code ? "\\" + code.toString(8).padStart(3, "0") : "?";
    }
  }
  return out;
}

/** Cut text with "..." so it fits in maxWidth points. */
export function fit(s: string, font: Font, size: number, maxWidth: number): string {
  const t = toWinAnsiText(s);
  if (textWidth(t, font, size) <= maxWidth) return t;
  let cut = t;
  while (cut.length > 0 && textWidth(cut + "...", font, size) > maxWidth) cut = cut.slice(0, -1);
  return cut + "...";
}

// ---------- Number formatting (no currency sign: the header states the currency) ----------

export function amount(centavos: number): string {
  const plain = centavosToPlain(centavos);
  const neg = plain.startsWith("-");
  const [whole, frac] = (neg ? plain.slice(1) : plain).split(".");
  return `${neg ? "-" : ""}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${frac}`;
}

function qty(milli: number): string {
  return milliToNumber(milli).toLocaleString("en-US", { maximumFractionDigits: 3 });
}

// ---------- Page drawing ----------

const PAGE_W = 842; // A4 landscape
const PAGE_H = 595;
const MARGIN = 36;

class Page {
  ops: string[] = [];
  text(x: number, y: number, s: string, font: Font = "F1", size = 8, align: "left" | "right" = "left", gray = 0) {
    const t = toWinAnsiText(s);
    const tx = align === "right" ? x - textWidth(t, font, size) : x;
    this.ops.push(`${gray} g BT /${font} ${size} Tf ${tx.toFixed(2)} ${y.toFixed(2)} Td (${pdfString(t)}) Tj ET`);
  }
  rect(x: number, y: number, w: number, h: number, gray: number) {
    this.ops.push(`${gray} g ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }
  line(x1: number, y1: number, x2: number, y2: number, width = 0.5, gray = 0.7) {
    this.ops.push(`${gray} G ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }
}

interface Column {
  title: string;
  width: number;
  align: "left" | "right";
  value: (l: LineResult) => string;
}

const COLUMNS: Column[] = [
  { title: "Work item / line", width: 158, align: "left", value: (l) => `${l.workItemName} – ${l.description}` },
  { title: "Material", width: 128, align: "left", value: (l) => l.materialName ?? "(none)" },
  { title: "Qty", width: 58, align: "right", value: (l) => `${qty(l.quantityMilli)} ${l.unit}` },
  { title: "Waste", width: 36, align: "right", value: (l) => `${bpToPercentString(l.wastageBp)}%` },
  { title: "Adj. qty", width: 58, align: "right", value: (l) => `${qty(l.adjustedQuantityMilli)} ${l.unit}` },
  { title: "Unit price", width: 60, align: "right", value: (l) => amount(l.unitPriceCentavos) + (l.priceSource === "manual" ? "*" : "") },
  { title: "Escal.", width: 36, align: "right", value: (l) => `${bpToPercentString(l.escalationBp)}%` },
  { title: "Markup", width: 38, align: "right", value: (l) => `${bpToPercentString(l.markupBp)}%` },
  { title: "Base", width: 66, align: "right", value: (l) => amount(l.baseCentavos) },
  { title: "Adjusted", width: 66, align: "right", value: (l) => amount(l.adjustedCentavos) },
  { title: "Difference", width: 66, align: "right", value: (l) => amount(l.differenceCentavos) },
];
const TABLE_W = COLUMNS.reduce((s, c) => s + c.width, 0);
const PAD = 3;

export interface PdfProjectInfo {
  name: string;
  location: string | null;
  isSample: boolean;
  finalizedAt: Date | string | null;
}

/** Build the bill-of-materials PDF and return its bytes. */
export function buildBudgetPdf(
  project: PdfProjectInfo,
  totals: ProjectTotals,
  currency: string,
  generatedAt: Date = new Date(),
): Uint8Array {
  const pages: Page[] = [];
  let page = new Page();
  let y = 0;
  const left = MARGIN;
  const ROW = 13;
  const FS = 7.5;

  const colX = (i: number) => left + COLUMNS.slice(0, i).reduce((s, c) => s + c.width, 0);

  function header(first: boolean) {
    y = PAGE_H - MARGIN;
    if (first) {
      page.text(left, y - 4, "Bill of Materials", "F2", 16);
      y -= 22;
      page.text(left, y, project.name, "F2", 10);
      const meta = [
        project.location,
        `Currency: ${currency}`,
        project.finalizedAt ? `Finalized ${new Date(project.finalizedAt).toISOString().slice(0, 10)}` : "Draft (not finalized)",
        `Generated ${generatedAt.toISOString().slice(0, 10)}`,
      ].filter(Boolean).join("  ·  ");
      y -= 13;
      page.text(left, y, meta, "F1", 8, "left", 0.35);
      if (project.isSample) {
        y -= 12;
        page.text(left, y, SAMPLE_LABEL, "F2", 8, "left", 0.45);
      }
      // Summary strip
      y -= 30;
      const items: [string, number][] = [
        ["Base subtotal", totals.baseCentavos],
        ["Adjusted subtotal", totals.adjustedCentavos],
        ["Difference", totals.differenceCentavos],
        [`Contingency (${bpToPercentString(totals.contingencyBp)}%)`, totals.contingencyCentavos],
        ["Grand total", totals.grandTotalCentavos],
      ];
      const boxW = TABLE_W / items.length;
      page.rect(left, y - 8, TABLE_W, 30, 0.95);
      items.forEach(([label, value], i) => {
        const x = left + i * boxW + 8;
        page.text(x, y + 12, label, "F1", 7, "left", 0.4);
        page.text(x, y - 1, `${currency} ${amount(value)}`, "F2", i === items.length - 1 ? 11 : 9);
      });
      y -= 28;
    }
    // Column headings
    y -= 14;
    page.rect(left, y - 4, TABLE_W, ROW + 2, 0.9);
    COLUMNS.forEach((c, i) => {
      const x = c.align === "right" ? colX(i) + c.width - PAD : colX(i) + PAD;
      page.text(x, y, c.title.toUpperCase(), "F2", 6.5, c.align, 0.3);
    });
    y -= ROW;
  }

  function ensureRoom(rows = 1) {
    if (y - rows * ROW < MARGIN + 16) {
      pages.push(page);
      page = new Page();
      header(false);
    }
  }

  header(true);

  for (const cat of totals.categories) {
    ensureRoom(3);
    page.rect(left, y - 4, TABLE_W, ROW, 0.96);
    page.text(left + PAD, y, cat.category, "F2", 8);
    y -= ROW;
    for (const l of cat.lines) {
      ensureRoom();
      COLUMNS.forEach((c, i) => {
        const v = fit(c.value(l), "F1", FS, c.width - PAD * 2);
        const x = c.align === "right" ? colX(i) + c.width - PAD : colX(i) + PAD;
        page.text(x, y, v, "F1", FS, c.align);
      });
      page.line(left, y - 4, left + TABLE_W, y - 4, 0.3, 0.85);
      y -= ROW;
    }
    ensureRoom();
    const subX = colX(8) - PAD;
    page.text(subX, y, `${cat.category} subtotal`, "F2", FS, "right");
    page.text(colX(9) - PAD, y, amount(cat.baseCentavos), "F2", FS, "right");
    page.text(colX(10) - PAD, y, amount(cat.adjustedCentavos), "F2", FS, "right");
    page.text(colX(11) - PAD, y, amount(cat.differenceCentavos), "F2", FS, "right");
    y -= ROW + 4;
  }

  // Totals block
  ensureRoom(4);
  page.line(left, y + 8, left + TABLE_W, y + 8, 1, 0.3);
  const rows: [string, number, boolean][] = [
    ["Subtotal (adjusted)", totals.adjustedCentavos, false],
    [`Contingency (${bpToPercentString(totals.contingencyBp)}% of adjusted subtotal)`, totals.contingencyCentavos, false],
    [`Grand total (${currency})`, totals.grandTotalCentavos, true],
  ];
  for (const [label, value, strong] of rows) {
    page.text(colX(9) - PAD, y - 4, label, strong ? "F2" : "F1", strong ? 10 : 8, "right");
    page.text(colX(10) - PAD, y - 4, amount(value), strong ? "F2" : "F1", strong ? 10 : 8, "right");
    y -= strong ? 16 : 13;
  }
  y -= 6;
  page.text(left, y - 4, "* manual price override. Adjusted = qty × (1 + wastage, rounded up for whole units) × unit price × (1 + escalation) × (1 + markup).", "F1", 6.5, "left", 0.45);
  pages.push(page);

  // Page numbers
  pages.forEach((p, i) => p.text(PAGE_W - MARGIN, MARGIN - 14, `Page ${i + 1} of ${pages.length}`, "F1", 7, "right", 0.5));

  return serialize(pages);
}

// ---------- File structure ----------

function serialize(pages: Page[]): Uint8Array {
  // Object numbers: 1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, then (page, content) pairs.
  const objects: string[] = [];
  const pageIds = pages.map((_, i) => 5 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((p, i) => {
    const pageId = pageIds[i];
    const contentId = pageId + 1;
    const stream = p.ops.join("\n");
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    // Stream content is pure ASCII (non-ASCII is octal-escaped), so string length = byte length.
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let out = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = out.length; // every char below is a single byte (latin1)
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefAt = out.length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;

  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}
