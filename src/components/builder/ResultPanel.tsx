import type { BuiltQuote } from "@/lib/builder.functions";
import { describeBreakdown } from "@/lib/pricing-core";
import { countLabel } from "@/lib/utils";
import { SheetPreview } from "./SheetPreview";
import type { Design } from "./DesignUploader";
function feetInches(inches: number) { const rounded = Math.round(inches); return `${Math.floor(rounded / 12)} ft ${rounded % 12}″`; }
export function ResultPanel({ quote, designs, onAdd, busy }: { quote: BuiltQuote; designs: Design[]; onAdd: () => void; busy: boolean }) {
  const a = quote.advisor;
  const name = a ? designs.find(d => d.id === a.upload_id)?.name ?? "this design" : "";
  return <section aria-labelledby="result-title">
    <h2 id="result-title" className="text-2xl">Your built sheet</h2>
    <div className="mt-6 grid gap-6 md:grid-cols-2"><SheetPreview quote={quote} designs={designs} />
    <div><div className="rounded-card border border-line p-6">
      <p className="text-xs text-stone">{countLabel(quote.design_count, "design")} · {countLabel(quote.piece_count, "piece")}</p>
      <p className="mt-4 font-bold text-ink">{describeBreakdown(quote.breakdown)}</p>
      <ul className="mt-4 space-y-3">{quote.lines.map(l => <li key={l.size_ft} className="flex justify-between gap-3 text-sm text-stone"><span>{l.count} × {l.size_ft} ft @ ${l.unit_price.toFixed(2)}</span><span>${l.line_total.toFixed(2)}</span></li>)}</ul>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4"><span className="font-bold">Total</span><span className="font-mono text-3xl font-bold">${quote.subtotal.toFixed(2)}</span></div>
      <p className="mt-2 text-xs text-stone">Shipping and tax are shown at checkout.</p>
      <button onClick={onAdd} disabled={busy} className="mt-6 w-full rounded-pill bg-ink px-6 py-3 font-bold text-paper disabled:opacity-50">{busy ? "Saving sheet…" : "Add built sheet to cart"}</button>
    </div>
    {a && <p className="mt-4 rounded-soft border border-gold/40 bg-gold/10 p-4 text-sm text-ink">You're paying for {feetInches(a.paid_inches)} and using {feetInches(a.used_inches)}. {a.extra_pieces} more of {name} at {a.width_in} × {a.height_in} inches {a.extra_pieces === 1 ? "fits" : "fit"} at no extra cost.</p>}
    </div></div>
  </section>;
}
