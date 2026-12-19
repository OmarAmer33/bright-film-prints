import { useState } from "react";
import type { BuiltRow } from "@/lib/builder-core";

export type Design = {
  id: string; name: string; signed_url: string | null; mime: string;
  width_px: number | null; height_px: number | null; width_in: number | null; height_in: number | null;
  rows: Array<{ qty: string; width_in: string; height_in: string; locked: boolean }>;
};
export function designRatio(d: Design) { return d.width_px && d.height_px ? d.width_px / d.height_px : d.width_in && d.height_in ? d.width_in / d.height_in : 1; }
export function builtInputs(designs: Design[]): BuiltRow[] { return designs.flatMap(d => d.rows.map(r => ({ upload_id: d.id, qty: Number(r.qty), width_in: Number(r.width_in), height_in: Number(r.height_in) }))); }
export function DesignUploader({ designs, onChange }: { designs: Design[]; onChange: (d: Design[]) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  async function upload(files: FileList | null) {
    if (!files || busy) return;
    if (designs.length + files.length > 20) { setError("Use at most 20 designs."); return; }
    setBusy(true); setError(null);
    const added: Design[] = [];
    try {
      for (const file of Array.from(files)) {
        const body = new FormData(); body.append("file", file);
        const res = await fetch("/api/uploads/upload", { method: "POST", body });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Upload failed.");
        if (!((json.width_px > 0 && json.height_px > 0) || (json.width_in > 0 && json.height_in > 0))) throw new Error(json.mime === "application/pdf" ? `We couldn't read the page size of ${file.name}. Export it again as a standard, unprotected PDF, or upload a PNG or JPG instead.` : `We couldn't read the size of ${file.name}. Save it again as a PNG or JPG and upload that copy.`);
        const ratio = json.width_px && json.height_px ? json.width_px / json.height_px : json.width_in / json.height_in;
        const width = json.width_px ? Math.max(0.001, Math.min(json.width_px / 300, 21.875)) : Number(json.width_in);
        added.push({ ...json, width_in: json.width_in ?? null, height_in: json.height_in ?? null, name: file.name, rows: [{ qty: "1", width_in: String(Number(width.toFixed(3))), height_in: String(Number((json.mime === "application/pdf" ? Number(json.height_in) : width / ratio).toFixed(3))), locked: true }] });
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { onChange([...designs, ...added]); setBusy(false); }
  }
  return <section aria-labelledby="designs-title">
    <h2 id="designs-title" className="text-2xl text-ink">Start with your artwork</h2>
    <p className="mt-2 text-sm text-stone">PNG, JPG or PDF · up to 50MB each · up to 20 designs</p>
    <div className="mt-6 rounded-card border-2 border-dashed border-line bg-paper p-6 text-center" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void upload(e.dataTransfer.files); }}>
      <label className="block text-sm font-bold text-ink" htmlFor="builder-files">Choose artwork files</label>
      <input id="builder-files" type="file" multiple accept="image/png,image/jpeg,application/pdf" disabled={busy} className="mt-4 max-w-full text-sm text-stone file:mr-3 file:rounded-pill file:border-0 file:bg-ink file:px-4 file:py-2 file:text-paper" onChange={e => { void upload(e.target.files); e.target.value = ""; }} />
      <p aria-live="polite" className="mt-3 text-xs text-stone">{busy ? "Uploading artwork…" : "Or drop your artwork files here."}</p>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-ember">{error}</p>}
    <ul className="mt-6 space-y-3">{designs.map(d => <li key={d.id} className="flex items-center gap-4 rounded-soft border border-line p-3">
      {d.mime !== "application/pdf" && d.signed_url ? <img src={d.signed_url} alt="" width={56} height={56} className="h-14 w-14 shrink-0 object-contain" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center bg-ink/5 text-xs">PDF</span>}
      <span className="min-w-0 flex-1 break-all text-sm font-bold text-ink">{d.name}</span>
      <button disabled={busy} className="shrink-0 text-xs text-stone underline" onClick={() => onChange(designs.filter(x => x.id !== d.id))} aria-label={`Remove ${d.name}`}>Remove</button>
    </li>)}</ul>
  </section>;
}
