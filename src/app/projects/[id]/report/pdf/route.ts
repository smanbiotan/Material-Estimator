import { loadForExport } from "@/server/export";
import { buildBudgetPdf } from "@/lib/pdf";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await loadForExport((await params).id, "pdf");
  if (r instanceof Response) return r;
  const bytes = buildBudgetPdf(r.data.project, r.totals, r.currency);
  return new Response(new Blob([bytes as BlobPart], { type: "application/pdf" }), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${r.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
