import { useState } from "react";
import { GAP } from "@/lib/pricing-core";
import type { BuiltQuote } from "@/lib/builder.functions";
import type { Design } from "./DesignUploader";

// Window the long strip so even a very large order has a bounded SVG.
export function SheetPreview({ quote, designs }: { quote: BuiltQuote; designs: Design[] }) {
  const [section, setSection] = useState(0);
  const paid = quote.breakdown.reduce((s, b) => s + b.size_ft * b.count * 12, 0);
  const sections = Math.ceil(paid / 120), current = Math.min(section, sections - 1);
  const start = current * 120, length = Math.min(120, paid - start);
  const cells: Array<{ x: number; y: number; w: number; h: number; url: string | null; label: string }> = [];
  quote.layout.forEach((r, designIndex) => {
    const d = designs.find(d => d.id === r.upload_id);
    const first = Math.max(0, Math.floor((start - r.start_in - GAP) / (r.height_in + GAP)));
    const last = Math.min(r.rows, Math.ceil((start + length - r.start_in) / (r.height_in + GAP)));
    for (let row = first; row < last && cells.length < 1000; row++) {
      for (let col = 0; col < r.per_row && row * r.per_row + col < r.qty && cells.length < 1000; col++) {
        cells.push({ x: GAP + col * (r.width_in + GAP), y: r.start_in + GAP + row * (r.height_in + GAP) - start, w: r.width_in, h: r.height_in, url: d?.mime !== "application/pdf" ? d?.signed_url ?? null : null, label: d?.name ?? `Design ${designIndex + 1}` });
      }
    }
  });
  return <section className="rounded-card border border-line p-4" aria-label="Nested sheet preview">
    <h3 className="text-lg font-bold">Nested sheet preview</h3><p className="mt-1 text-xs text-stone">22-inch film · schematic, not a print file</p>
    <div className="mt-4 flex justify-center bg-ink/5 p-3">
      <svg role="img" aria-label="Artwork laid out in rows on the film" viewBox={`0 0 22 ${length}`} width="220" height="600" className="max-w-full text-ink" style={{ height: Math.min(600, length * 10) }} preserveAspectRatio="xMidYMin meet">
        <rect width="22" height={length} fill="var(--color-paper)" stroke="currentColor" strokeWidth="0.08" />
        <rect y={Math.max(0, quote.total_length_in - start)} width="22" height={Math.max(0, start + length - quote.total_length_in)} fill="var(--color-gold)" opacity="0.25" />
        {cells.map((c, i) => <g key={i}><rect x={c.x} y={c.y} width={c.w} height={c.h} fill="var(--color-paper)" stroke="currentColor" strokeWidth="0.04" />{c.url ? <image href={c.url} x={c.x} y={c.y} width={c.w} height={c.h} preserveAspectRatio="none" /> : <text x={c.x + c.w / 2} y={c.y + c.h / 2} fontSize={Math.min(c.w / 4, 0.8)} textAnchor="middle">PDF</text>}<title>{c.label}</title></g>)}
      </svg>
    </div>
    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-stone"><button className="underline disabled:opacity-30" disabled={current === 0} onClick={() => setSection(current - 1)}>Previous 10 ft</button><span>Showing {start / 12}–{(start + length) / 12} ft of {paid / 12} ft of film</span><button className="underline disabled:opacity-30" disabled={current + 1 === sections} onClick={() => setSection(current + 1)}>Next 10 ft</button></div>
    {cells.length >= 1000 && <p className="mt-2 text-xs text-stone">Dense preview: some repeated pieces are hidden. All pieces are included in the calculation.</p>}
    <p className="mt-2 text-xs text-stone">Shaded film is unused paid space.</p>
  </section>;
}
