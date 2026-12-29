import { useState } from "react";
import type { BuiltRow } from "@/lib/builder-core";
import { UploadError, uploadFile, type UploadSession } from "@/lib/upload-client";
import { UPLOAD_SIZE_COPY } from "@/lib/uploads-core";

export type Design = {
  id: string; name: string; signed_url: string | null; mime: string;
  width_px: number | null; height_px: number | null; width_in: number | null; height_in: number | null;
  rows: Array<{ qty: string; width_in: string; height_in: string; locked: boolean }>;
};
export function designRatio(d: Design) { return d.width_px && d.height_px ? d.width_px / d.height_px : d.width_in && d.height_in ? d.width_in / d.height_in : 1; }
export function builtInputs(designs: Design[]): BuiltRow[] { return designs.flatMap(d => d.rows.map(r => ({ upload_id: d.id, qty: Number(r.qty), width_in: Number(r.width_in), height_in: Number(r.height_in) }))); }
export function DesignUploader({ designs, onChange }: { designs: Design[]; onChange: (d: Design[]) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  // Files not yet uploaded after a failure, and where the first one stopped, so "Try again" continues.
  const [retry, setRetry] = useState<{ files: File[]; session: UploadSession | null } | null>(null);
  // Designs whose thumbnail could not be drawn; they show a file-type tile instead.
  const [noThumb, setNoThumb] = useState<string[]>([]);
  async function upload(list: FileList | File[] | null, resume: UploadSession | null = null) {
    if (!list || busy) return;
    const files = Array.from(list);
    if (designs.length + files.length > 20) { setError("Use at most 20 designs."); return; }
    setBusy(true); setError(null); setRetry(null);
    const added: Design[] = [];
    try {
      for (const [index, file] of files.entries()) {
        let json;
        try {
          json = await uploadFile(file, { resume: index === 0 ? resume : null, onProgress: f => setStatus(`Uploading ${file.name} · ${Math.floor(f * 100)}%${files.length > 1 ? ` (file ${index + 1} of ${files.length})` : ""}`) });
        } catch (e) {
          setRetry({ files: files.slice(index), session: e instanceof UploadError ? e.session : null });
          throw e;
        }
        if (!((Number(json.width_px) > 0 && Number(json.height_px) > 0) || (Number(json.width_in) > 0 && Number(json.height_in) > 0))) throw new Error(json.mime === "application/pdf" ? `We couldn't read the page size of ${file.name}. Export it again as a standard, unprotected PDF, or upload a PNG or JPG instead.` : `We couldn't read the size of ${file.name}. Save it again as a PNG or JPG and upload that copy.`);
        const ratio = json.width_px && json.height_px ? json.width_px / json.height_px : Number(json.width_in) / Number(json.height_in);
        const width = json.width_px ? Math.max(0.001, Math.min(json.width_px / 300, 21.875)) : Number(json.width_in);
        added.push({ ...json, width_in: json.width_in ?? null, height_in: json.height_in ?? null, name: file.name, rows: [{ qty: "1", width_in: String(Number(width.toFixed(3))), height_in: String(Number((json.mime === "application/pdf" ? Number(json.height_in) : width / ratio).toFixed(3))), locked: true }] });
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { onChange([...designs, ...added]); setBusy(false); setStatus(""); }
  }
  return <section aria-labelledby="designs-title">
    <h2 id="designs-title" className="text-2xl text-ink">Start with your artwork</h2>
    <p className="mt-2 text-sm text-stone">{UPLOAD_SIZE_COPY} · up to 20 designs</p>
    <div className="mt-6 rounded-card border-2 border-dashed border-line bg-paper p-6 text-center" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void upload(e.dataTransfer.files); }}>
      <label className="block text-sm font-bold text-ink" htmlFor="builder-files">Choose artwork files</label>
      <input id="builder-files" type="file" multiple accept="image/png,image/jpeg,application/pdf" disabled={busy} className="mt-4 max-w-full text-sm text-stone file:mr-3 file:rounded-pill file:border-0 file:bg-ink file:px-4 file:py-2 file:text-paper" onChange={e => { void upload(e.target.files); e.target.value = ""; }} />
      <p aria-live="polite" className="mt-3 text-xs text-stone">{busy ? status || "Uploading artwork…" : "Or drop your artwork files here."}</p>
    </div>
    {error && <div role="alert" className="mt-3"><p className="text-sm text-ember">{error}</p>{retry && <button type="button" disabled={busy} className="mt-2 rounded-pill border border-ink px-4 py-1.5 text-sm font-medium text-ink" onClick={() => void upload(retry.files, retry.session)}>Try again</button>}</div>}
    <ul className="mt-6 space-y-3">{designs.map(d => <li key={d.id} className="flex items-center gap-4 rounded-soft border border-line p-3">
      {d.mime !== "application/pdf" && d.signed_url && !noThumb.includes(d.id) ? <img src={d.signed_url} alt="" width={56} height={56} className="h-14 w-14 shrink-0 object-contain" onError={() => setNoThumb(ids => [...ids, d.id])} /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center bg-ink/5 text-xs">{d.mime === "application/pdf" ? "PDF" : d.mime === "image/png" ? "PNG" : "JPG"}</span>}
      <span className="min-w-0 flex-1 break-all text-sm font-bold text-ink">{d.name}</span>
      <button disabled={busy} className="shrink-0 text-xs text-stone underline" onClick={() => onChange(designs.filter(x => x.id !== d.id))} aria-label={`Remove ${d.name}`}>Remove</button>
    </li>)}</ul>
  </section>;
}
