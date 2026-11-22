import { SAMPLE_LABEL } from "@/lib/sample-data";

export function SampleBadge() {
  return (
    <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800" title={SAMPLE_LABEL}>
      Sample data
    </span>
  );
}
