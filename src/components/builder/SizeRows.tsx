import { DpiBadge } from "@/components/upload/DpiBadge";
import { effectiveDpi, ratioDistorted } from "@/lib/builder-core";
import { designRatio, type Design } from "./DesignUploader";

export function SizeRows({ designs, onChange }: { designs: Design[]; onChange: (d: Design[]) => void }) {
  function change(id: string, index: number, field: "qty" | "width_in" | "height_in", value: string) {
    onChange(designs.map(d => d.id !== id ? d : { ...d, rows: d.rows.map((r, i) => {
      if (i !== index) return r;
      const next = { ...r, [field]: value };
      if (r.locked && value !== "" && field !== "qty") {
        const ratio = designRatio(d);
        if (field === "width_in") next.height_in = String(Number((Number(value) / ratio).toFixed(3)));
        else next.width_in = String(Number((Number(value) * ratio).toFixed(3)));
      }
      return next;
    }) }));
  }
  return <section aria-labelledby="sizes-title">
    <h2 id="sizes-title" className="text-2xl">Sizes & quantities</h2><p className="mt-2 text-sm text-stone">Choose physical print sizes in inches. Each design can have several sizes.</p>
    <div className="mt-6 space-y-6">{designs.map(d => <section key={d.id} className="rounded-card border border-line p-4 sm:p-6" aria-label={d.name}>
      <h3 className="break-all text-lg font-bold text-ink">{d.name}</h3>
      {d.mime === "application/pdf" ? <p className="mt-2 text-xs text-stone">PDF — resolution not checked</p> : d.width_px && <p className="mt-2 text-xs text-stone">Prints well up to {(d.width_px / 300).toFixed(1)} inches wide.</p>}
      {d.rows.map((r, i) => <div key={i} className="mt-5 border-t border-line pt-4" role="group" aria-label={`Size row ${i + 1}`}>
        <div className="grid grid-cols-3 gap-3">{([
          ["qty", "Quantity", "1", "100000", "1"], ["width_in", "Width (in)", "0.001", "21.875", "any"], ["height_in", "Height (in)", "0.001", "360", "any"],
        ] as const).map(([key, label, min, max, step]) => <label key={key} className="text-xs font-bold text-stone">{label}<input aria-label={label} type="number" min={min} max={max} step={step} value={r[key]} onChange={e => change(d.id, i, key, e.target.value)} className="mt-2 w-full min-w-0 rounded-soft border border-line bg-paper px-2 py-2 text-sm text-ink" /></label>)}</div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-stone"><input type="checkbox" checked={r.locked} onChange={e => onChange(designs.map(x => x.id === d.id ? { ...x, rows: x.rows.map((row, n) => n === i ? { ...row, locked: e.target.checked, ...(e.target.checked ? { height_in: String(Number((Number(row.width_in) / designRatio(d)).toFixed(3))) } : {}) } : row) } : x))} />Lock aspect ratio</label>
          {d.rows.length > 1 && <button className="text-xs text-stone underline" onClick={() => onChange(designs.map(x => x.id === d.id ? { ...x, rows: x.rows.filter((_, n) => n !== i) } : x))}>Remove size</button>}
        </div>
        {!r.locked && ratioDistorted(Number(r.width_in), Number(r.height_in), designRatio(d)) && <p className="mt-3 text-xs text-ember">This size changes the artwork's proportions by more than 2%. It will look stretched.</p>}
        {d.mime !== "application/pdf" && d.width_px !== null && Number(r.width_in) > 0 && <DpiBadge dpi={effectiveDpi(d.width_px, d.height_px, Number(r.width_in), Number(r.height_in))} showSharpen={false} />}
      </div>)}
      <button disabled={designs.reduce((s, x) => s + x.rows.length, 0) >= 50} className="mt-4 rounded-pill border border-line px-4 py-2 text-xs font-bold text-ink disabled:opacity-40" onClick={() => onChange(designs.map(x => x.id === d.id ? { ...x, rows: [...x.rows, { ...(x.rows[0]!), qty: "1" }] } : x))}>Add another size</button>
    </section>)}</div>
  </section>;
}
