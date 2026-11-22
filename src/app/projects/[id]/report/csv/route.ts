import { loadForExport } from "@/server/export";
import { buildBudgetCsv } from "@/lib/csv";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await loadForExport((await params).id, "csv");
  if (r instanceof Response) return r;
  return new Response(buildBudgetCsv(r.data.project, r.totals, r.currency), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${r.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
