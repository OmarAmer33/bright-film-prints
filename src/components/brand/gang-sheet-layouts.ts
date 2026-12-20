import { composeBuiltSheet } from "../../lib/builder-core";
import { GAP, SHEET_WIDTH_IN } from "../../lib/pricing-core";

/**
 * Example orders for the homepage illustration. Nothing here states a length,
 * a position or a spare count: every one of those comes from composeBuiltSheet,
 * the function that lays out and prices real builder orders, so the drawing and
 * its "Room for N more" label cannot disagree with the product.
 *
 * width_in runs across the 22-inch film, height_in along its length, exactly
 * as in the builder. Each band is copies of ONE design; designs never share a band.
 */
export type SheetShape = "circle" | "rect" | "pill" | "diamond";
export type SheetBand = { shape: SheetShape; fill: string; qty: number; width_in: number; height_in: number };

export const SHEET_LAYOUT_INPUTS: SheetBand[][] = [
  [
    { shape: "circle", fill: "fill-sun", qty: 8, width_in: 5, height_in: 5 },
    { shape: "rect", fill: "fill-ember", qty: 2, width_in: 10, height_in: 6 },
    { shape: "pill", fill: "fill-gold", qty: 7, width_in: 3, height_in: 7 },
    { shape: "rect", fill: "fill-ink", qty: 3, width_in: 6.5, height_in: 6.5 },
  ],
  [
    { shape: "pill", fill: "fill-ink", qty: 15, width_in: 4, height_in: 2.5 },
    { shape: "circle", fill: "fill-sun", qty: 3, width_in: 7, height_in: 7 },
    { shape: "rect", fill: "fill-gold", qty: 4, width_in: 10, height_in: 3.9 },
    { shape: "diamond", fill: "fill-ember", qty: 5, width_in: 4.25, height_in: 4.25 },
  ],
  [
    { shape: "rect", fill: "fill-gold", qty: 4, width_in: 10, height_in: 5.2 },
    { shape: "circle", fill: "fill-ember", qty: 2, width_in: 10, height_in: 10 },
    { shape: "rect", fill: "fill-sun", qty: 6, width_in: 6.5, height_in: 4 },
    { shape: "rect", fill: "fill-ink", qty: 7, width_in: 3, height_in: 3 },
  ],
];

export type SheetCell = { shape: SheetShape; fill: string; band: number; along_in: number; across_in: number; length_in: number; width_in: number };

export function resolveSheetLayout(bands: SheetBand[]) {
  const built = composeBuiltSheet(
    bands.map((b, i) => ({
      upload_id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      qty: b.qty,
      width_in: b.width_in,
      height_in: b.height_in,
    })),
  );
  const cells: SheetCell[] = [];
  built.layout.forEach((row, band) => {
    const src = bands[band];
    if (!src) return;
    // Copies sit side by side across the film; the stack is centred on it for display.
    const stack = row.per_row * (row.width_in + GAP) - GAP;
    const top = (SHEET_WIDTH_IN - stack) / 2;
    for (let n = 0; n < row.qty; n++) {
      const column = Math.floor(n / row.per_row);
      const slot = n % row.per_row;
      cells.push({
        shape: src.shape,
        fill: src.fill,
        band,
        along_in: row.start_in + GAP + column * (row.height_in + GAP),
        across_in: top + slot * (row.width_in + GAP),
        length_in: row.height_in,
        width_in: row.width_in,
      });
    }
  });
  return {
    cells,
    bands: built.layout,
    breakdown: built.breakdown,
    used_in: built.total_length_in,
    paid_in: built.breakdown.reduce((sum, line) => sum + line.size_ft * 12 * line.count, 0),
    extra_pieces: built.advisor?.extra_pieces ?? 0,
  };
}

export const SHEET_LAYOUTS = SHEET_LAYOUT_INPUTS.map(resolveSheetLayout);
