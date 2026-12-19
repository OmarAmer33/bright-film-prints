import { dpiTone } from "@/lib/builder-core";

export function DpiBadge({ dpi, showSharpen = true }: { dpi: number; showSharpen?: boolean }) {
  const tone = dpiTone(dpi);
  const label = tone === "good" ? "Print-ready" : tone === "warning" ? "may print soft" : "likely to print poorly";
  const style = tone === "good" ? "border-ink/30 bg-ink/5 text-ink" : tone === "warning" ? "border-gold/50 bg-gold/15 text-ink" : "border-ember/40 bg-ember/10 text-ember";
  return <div className={`mt-4 rounded-soft border px-3 py-2 text-sm ${style}`}>
    <div className="flex items-center justify-between gap-3"><span className="font-bold">{label}</span><span className="font-mono text-xs">{Math.round(dpi)} DPI</span></div>
    {tone === "poor" && showSharpen && <div className="mt-1 text-xs">We recommend sharpening, but you can still order. <a href="/tools/upscale" className="underline underline-offset-2">Sharpen this?</a></div>}
  </div>;
}
