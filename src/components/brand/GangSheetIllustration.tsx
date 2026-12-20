import { useId, useState, type CSSProperties } from "react";
import { SHEET_WIDTH_IN } from "@/lib/pricing-core";
import { SHEET_LAYOUTS, type SheetCell } from "./gang-sheet-layouts";

/**
 * Homepage product illustration: 22-inch film lying lengthways, each design
 * repeated in its own band, and a warm hatched strip of paid film at the end.
 *
 * - Geometry and the "Room for N more" count both come from composeBuiltSheet
 *   (see gang-sheet-layouts.ts). Never type a count in here.
 * - A shared soft mask prints contents left to right; the exit still fades
 *   to bare film. CSS alone drives both, without moving any artwork.
 * - Reduced motion, and the stop button, both show the first layout complete.
 * - One image for assistive technology: no live region, description is generic.
 * - Colours are brand tokens only; shapes are plain geometry, no logos or marks.
 */
const S = 5; // drawing units per inch
const X0 = 46;
const Y0 = 6;
const INSET = 0.3; // inches trimmed off each side of a cell so neighbours stay distinct
const SHEET_H = SHEET_WIDTH_IN * S;
const SHEET_W = (SHEET_LAYOUTS[0]?.paid_in ?? 36) * S;
const VIEW_W = X0 + SHEET_W + 4;
const VIEW_H = Y0 + SHEET_H + 22;
// The visible window starts inside the old left and top margins, now that the
// width label is only three characters. The window moves; X0, Y0, VIEW_W and
// VIEW_H do not, so every mask keeps the coordinates it has always had.
const VIEW_X = 17;
const VIEW_Y = 4;

function Shape({ cell }: { cell: SheetCell }) {
  const x = X0 + (cell.along_in + INSET) * S;
  const y = Y0 + (cell.across_in + INSET) * S;
  const w = (cell.length_in - 2 * INSET) * S;
  const h = (cell.width_in - 2 * INSET) * S;
  if (cell.shape === "circle") return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} className={cell.fill} />;
  if (cell.shape === "diamond")
    return <polygon points={`${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`} className={cell.fill} />;
  const r = Math.min(w, h) * (cell.shape === "pill" ? 0.5 : 0.2);
  return <rect x={x} y={y} width={w} height={h} rx={r} className={cell.fill} />;
}

export function GangSheetIllustration() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const titleId = `gsi-title-${uid}`;
  const descId = `gsi-desc-${uid}`;
  const hatchId = `gsi-hatch-${uid}`;
  const [playing, setPlaying] = useState(true);

  return (
    <div className={`absolute inset-0 flex flex-col items-center gap-1.5 px-2 pt-2 pb-3 sm:gap-2 sm:px-3 sm:pt-3 sm:pb-4 ${playing ? "bt-sheet-running" : ""}`}>
      <p className="bt-sheet-caption shrink-0 text-center font-display font-extrabold text-ink">
        <span>Several designs.</span>{" "}<span className="text-ember">One sheet.</span>
      </p>
      <div className="min-h-0 w-full flex-1">
        <svg
          viewBox={`${VIEW_X} ${VIEW_Y} ${VIEW_W - VIEW_X} ${VIEW_H - VIEW_Y}`}
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descId}
          className={`h-full w-full ${playing ? "bt-sheet-cycle" : ""}`}
        >
          <title id={titleId}>Several designs on a gang sheet</title>
          <desc id={descId}>
            Illustration of film 22 inches wide, lying lengthways. Each abstract design is repeated in its own band
            along the film. A warm shaded strip of paid-for film is left at the end, labelled with how many more of
            the most-repeated design would fit at no extra cost. The example changes to show different mixes of
            designs. The layout is illustrative and not to scale; spare capacity depends on your order.
          </desc>
          <defs>
            <linearGradient id={`${uid}-print-edge`} gradientUnits="userSpaceOnUse" x1={X0 + SHEET_W} y1="0" x2={X0 + SHEET_W + 7} y2="0">
              <stop offset="0" style={{ stopColor: "var(--ink)" }} />
              <stop offset="1" style={{ stopColor: "var(--ink)" }} stopOpacity="0" />
            </linearGradient>
            {SHEET_LAYOUTS.map((layout, i) => {
              const tailX = X0 + layout.used_in * S;
              const stretch = SHEET_W / (SHEET_W - layout.used_in * S);
              return (
                <g key={i}>
                  <mask id={`${uid}-print-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width={VIEW_W} height={VIEW_H} style={{ maskType: "alpha" }}>
                    <rect className="bt-sheet-print" x={X0} y="0" width={SHEET_W + 7} height={VIEW_H} fill={`url(#${uid}-print-edge)`} style={{ "--bt-sheet-index": i, "--bt-print-travel": `${SHEET_W + 7}px` } as CSSProperties} />
                  </mask>
                  {/* Map the below-sheet label onto the tail's horizontal span.
                      It shares the exact same edge and clock, not a staged delay. */}
                  <mask id={`${uid}-label-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width={VIEW_W} height={VIEW_H} style={{ maskType: "alpha" }}>
                    <g transform={`translate(${X0 - tailX * stretch} 0) scale(${stretch} 1)`}>
                      <rect className="bt-sheet-print" x={X0} y="0" width={SHEET_W + 7} height={VIEW_H} fill={`url(#${uid}-print-edge)`} style={{ "--bt-sheet-index": i, "--bt-print-travel": `${SHEET_W + 7}px` } as CSSProperties} />
                    </g>
                  </mask>
                </g>
              );
            })}
            <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className="stroke-gold" strokeOpacity="0.55" strokeWidth="1.5" />
            </pattern>
          </defs>

          {/* The drawing itself is hidden from assistive technology: the title and
              description above speak for it, so the changing labels are never read out. */}
          <g aria-hidden="true">
          {/* Width dimension rule on the short edge; label kept horizontal. */}
          <g className="stroke-ink" strokeWidth="1" fill="none">
            <line x1={X0 - 6} y1={Y0} x2={X0 - 6} y2={Y0 + SHEET_H} />
            <line x1={X0 - 9} y1={Y0} x2={X0 - 3} y2={Y0} />
            <line x1={X0 - 9} y1={Y0 + SHEET_H} x2={X0 - 3} y2={Y0 + SHEET_H} />
          </g>
          {/* Double prime (U+2033), the inch mark; the description above keeps the word. */}
          <text x={X0 - 12} y={Y0 + SHEET_H / 2 + 3.3} textAnchor="end" className="fill-ink font-sans" fontSize="9.5" fontWeight="600">
            {"22\u2033"}
          </text>

          {/* Film sheet */}
          <rect
            x={X0}
            y={Y0}
            width={SHEET_W}
            height={SHEET_H}
            rx="2"
            className="fill-paper stroke-line"
            strokeWidth="1"
            style={{ filter: "drop-shadow(0 6px 10px color-mix(in oklab, var(--ember) 16%, transparent))" }}
          />

          {SHEET_LAYOUTS.map((layout, i) => {
            const tailX = X0 + layout.used_in * S;
            const tailW = SHEET_W - layout.used_in * S - 0.5;
            const leaderX = tailX + tailW / 2;
            return (
              <g
                key={i}
                className="bt-sheet-layer"
                data-first={i === 0 ? "true" : undefined}
                style={{ "--bt-sheet-index": i } as CSSProperties}
              >
                <g mask={`url(#${uid}-print-${i})`}>
                {layout.cells.map((cell, n) => (
                  <Shape key={n} cell={cell} />
                ))}
                <rect x={tailX} y={Y0 + 0.5} width={tailW} height={SHEET_H - 1} className="fill-gold/10" />
                <rect x={tailX} y={Y0 + 0.5} width={tailW} height={SHEET_H - 1} fill={`url(#${hatchId})`} />
                <line x1={tailX} y1={Y0} x2={tailX} y2={Y0 + SHEET_H} className="stroke-ink" strokeWidth="1" strokeDasharray="4 3" />
                </g>
                {layout.extra_pieces > 0 && (
                  <g mask={`url(#${uid}-label-${i})`}>
                    <line x1={leaderX} y1={Y0 + SHEET_H - 7} x2={leaderX} y2={Y0 + SHEET_H + 8} className="stroke-ink" strokeWidth="1" />
                    <circle cx={leaderX} cy={Y0 + SHEET_H - 7} r="1.8" className="fill-ink" />
                    <text x={X0 + SHEET_W} y={Y0 + SHEET_H + 17} textAnchor="end" className="fill-ink font-sans" fontSize="9.5" fontWeight="600">
                      Room for {layout.extra_pieces} more at no extra cost
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          </g>
        </svg>
      </div>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause illustration" : "Play illustration"}
        className="absolute bottom-2 left-2 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-paper/80 text-ink/70 hover:text-ink motion-reduce:hidden"
      >
        <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3 w-3 fill-current">
          {playing ? (
            <>
              <rect x="2.5" y="2" width="2.5" height="8" rx="0.5" />
              <rect x="7" y="2" width="2.5" height="8" rx="0.5" />
            </>
          ) : (
            <path d="M3.5 2v8l6.5-4z" />
          )}
        </svg>
      </button>
    </div>
  );
}
