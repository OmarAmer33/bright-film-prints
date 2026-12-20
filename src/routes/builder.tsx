import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { SiteHeader } from "@/components/brand/SiteHeader";
import { SiteFooter } from "@/components/brand/SiteFooter";
import { DesignUploader, builtInputs, type Design } from "@/components/builder/DesignUploader";
import { SizeRows } from "@/components/builder/SizeRows";
import { ResultPanel } from "@/components/builder/ResultPanel";
import { quoteBuiltSheet, saveBuiltSheet, type BuiltQuote } from "@/lib/builder.functions";
import { useCart } from "@/lib/cart-store";

const title = "Guided gang sheet builder — Bright Transfers";
const description = "Upload your designs, choose print sizes and quantities, and combine them on one priced gang sheet.";
export const Route = createFileRoute("/builder")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: BuilderPage,
});
function BuilderPage() {
  const [designs, setDesigns] = useState<Design[]>([]), [step, setStep] = useState(1), [quote, setQuote] = useState<BuiltQuote | null>(null);
  const [added, setAdded] = useState(false);
  const navigate = useNavigate();
  const addItem = useCart(s => s.addItem);
  const quoteFn = useServerFn(quoteBuiltSheet), saveFn = useServerFn(saveBuiltSheet);
  const quoteMutation = useMutation({ mutationFn: quoteFn, onSuccess: data => { setQuote(data); setStep(3); } });
  const saveMutation = useMutation({ mutationFn: saveFn, onSuccess: async data => {
    const q = data.quote;
    addItem({ source: "builder", kind: "built", built_sheet_id: data.built_sheet_id, label: "Built gang sheet", design_count: q.design_count, piece_count: q.piece_count, breakdown: q.lines, line_total: q.subtotal });
    setAdded(true); await navigate({ to: "/cart" });
  } });
  const busy = quoteMutation.isPending || saveMutation.isPending;
  function edit(d: Design[]) { setDesigns(d); setQuote(null); setAdded(false); quoteMutation.reset(); saveMutation.reset(); }
  return <div className="min-h-screen bg-paper text-ink"><SiteHeader />
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ember">Guided builder</p><h1 className="mt-3 text-3xl sm:text-5xl">Several designs. One sheet.</h1><p className="mt-4 max-w-xl text-stone">Choose your sizes and quantities. We'll lay out the rows together and calculate your sheet price.</p>
      <ol className="my-8 grid grid-cols-3 gap-2 border-y border-line py-4 text-xs sm:text-sm" aria-label="Builder steps">{["Designs", "Sizes & quantities", "Result"].map((name, i) => <li key={name} aria-current={step === i + 1 ? "step" : undefined} className={step === i + 1 ? "font-bold text-ember" : "text-stone"}>{i + 1}. {name}</li>)}</ol>
      {step === 1 && <DesignUploader designs={designs} onChange={edit} />}
      {step === 2 && <p className="mb-6 text-sm text-stone">Wide artwork, or just one design? <Link to="/upload" className="font-medium text-ink underline underline-offset-4">Upload it on its own →</Link></p>}
      {step === 2 && <fieldset disabled={busy} className="min-w-0"><SizeRows designs={designs} onChange={edit} /></fieldset>}
      {step === 3 && quote && <ResultPanel quote={quote} designs={designs} busy={busy || added} onAdd={() => saveMutation.mutate({ data: builtInputs(designs) })} />}
      {(quoteMutation.error || saveMutation.error) && <p role="alert" className="mt-5 text-sm text-ember">{(quoteMutation.error || saveMutation.error)?.message}</p>}
      <div className="mt-8 flex items-center justify-between gap-4">
        {step > 1 ? <button disabled={busy} className="text-sm text-stone underline" onClick={() => { setStep(step - 1); quoteMutation.reset(); saveMutation.reset(); }}>Back</button> : <span />}
        {step === 1 && <button disabled={designs.length === 0} className="rounded-pill bg-ink px-6 py-3 text-sm font-bold text-paper disabled:opacity-40" onClick={() => setStep(2)}>Choose sizes & quantities →</button>}
        {step === 2 && <button disabled={busy} className="rounded-pill bg-ink px-6 py-3 text-sm font-bold text-paper disabled:opacity-40" onClick={() => quoteMutation.mutate({ data: builtInputs(designs) })}>{busy ? "Calculating…" : "Calculate my sheet →"}</button>}
      </div>
    </main><SiteFooter /></div>;
}
