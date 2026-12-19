import { computeSheet, breakdownForLength, normalizeBreakdown, GAP, USABLE_WIDTH } from "./pricing-core";

export type BuiltRow = { upload_id: string; qty: number; width_in: number; height_in: number };
export type BuiltLayoutRow = BuiltRow & { per_row: number; rows: number; length_in: number; start_in: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateBuiltRows(raw: unknown): BuiltRow[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) throw new Error("Use between 1 and 50 size rows.");
  const rows = raw.map((entry): BuiltRow => {
    const r = (entry ?? {}) as Record<string, unknown>;
    const upload_id = typeof r.upload_id === "string" ? r.upload_id : "";
    const qty = Number(r.qty), width_in = Number(r.width_in), height_in = Number(r.height_in);
    if (!UUID.test(upload_id)) throw new Error("Invalid artwork reference.");
    if (!Number.isInteger(qty) || qty < 1 || qty > 100000) throw new Error("Quantity must be a whole number between 1 and 100,000.");
    if (!Number.isFinite(width_in) || width_in <= 0 || width_in > USABLE_WIDTH) throw new Error(`Width must be greater than 0 and at most ${USABLE_WIDTH} inches.`);
    if (!Number.isFinite(height_in) || height_in <= 0 || height_in > 360) throw new Error("Height must be greater than 0 and at most 360 inches.");
    return { upload_id, qty, width_in, height_in };
  });
  if (new Set(rows.map(r => r.upload_id)).size > 20) throw new Error("Use at most 20 designs.");
  return rows;
}

export function composeBuiltSheet(input: BuiltRow[]) {
  const validated = validateBuiltRows(input);
  let total_length_in = 0;
  const layout: BuiltLayoutRow[] = validated.map(row => {
    const comp = computeSheet({ design_w: row.width_in, design_h: row.height_in, qty: row.qty });
    if (comp.over_width || !Number.isFinite(comp.length_in) || comp.length_in <= 0 || row.height_in > 360) throw new Error("This design cannot fit on the film.");
    const result = { ...row, per_row: comp.per_row, rows: comp.rows, length_in: comp.length_in, start_in: total_length_in };
    total_length_in += comp.length_in;
    return result;
  });
  const breakdown = normalizeBreakdown(breakdownForLength(total_length_in));
  const paid_inches = breakdown.reduce((s, b) => s + b.size_ft * 12 * b.count, 0);
  const largest = layout.reduce((best, row) => row.qty > best.qty ? row : best);
  const extra_rows = Math.floor(Math.max(0, paid_inches - total_length_in) / (largest.height_in + GAP));
  const advisor = extra_rows >= 1 ? { upload_id: largest.upload_id, width_in: largest.width_in, height_in: largest.height_in, extra_rows, extra_pieces: extra_rows * largest.per_row, paid_inches, used_inches: total_length_in } : null;
  return { layout, total_length_in, breakdown, advisor, design_count: new Set(validated.map(r => r.upload_id)).size, piece_count: validated.reduce((s, r) => s + r.qty, 0) };
}

// Display-only helpers; they never affect pricing or validation.
export function dpiTone(dpi: number): "good" | "warning" | "poor" { return dpi >= 300 ? "good" : dpi >= 150 ? "warning" : "poor"; }
// The one tolerance shared by the stretch warning and the DPI badge.
export const RATIO_TOLERANCE = 0.02;
export function ratioDistorted(width: number, height: number, nativeRatio: number) { return height > 0 && nativeRatio > 0 && Math.abs(width / height / nativeRatio - 1) > RATIO_TOLERANCE; }
// DPI the badge reports. Within the tolerance the print is not stretched, so the
// horizontal figure stands alone (a rounded display height must never drop a tier).
// Outside it, the weaker of the two axes is the honest number.
export function effectiveDpi(width_px: number, height_px: number | null | undefined, width_in: number, height_in: number): number {
  const horizontal = width_px / width_in;
  if (!height_px || !(height_px > 0) || !(height_in > 0)) return horizontal;
  return ratioDistorted(width_in, height_in, width_px / height_px) ? Math.min(horizontal, height_px / height_in) : horizontal;
}
// For a surface that offers "Rotate 90°" (/upload single design): a size that matches the
// artwork turned on its side is a rotation, not a stretch, so measure it turned. The builder
// has no rotation and must keep calling effectiveDpi directly.
export function effectiveDpiAllowingRotation(width_px: number, height_px: number | null | undefined, width_in: number, height_in: number): number {
  const turned = !!height_px && height_px > 0 && ratioDistorted(width_in, height_in, width_px / height_px) && !ratioDistorted(width_in, height_in, height_px / width_px);
  return turned ? effectiveDpi(height_px, width_px, width_in, height_in) : effectiveDpi(width_px, height_px, width_in, height_in);
}

export function validateWizardCheckout(raw: Record<string, unknown>): { built_sheet_id: string; claimed_breakdown: { size_ft: number; count: number }[] } {
  const id = raw.built_sheet_id;
  if (typeof id !== "string" || !UUID.test(id)) throw new Error("Invalid built sheet reference.");
  if (["upload_id", "design_w", "design_h", "job_qty"].some(key => Object.prototype.hasOwnProperty.call(raw, key))) throw new Error("Malformed built sheet item: do not send single-design fields.");
  const claim = raw.claimed_breakdown;
  if (!Array.isArray(claim) || claim.length < 1 || claim.length > 50) throw new Error("Built sheets require a claimed sheet breakdown.");
  const claimed_breakdown = claim.map(entry => {
    const r = (entry ?? {}) as Record<string, unknown>;
    const size_ft = Number(r.size_ft), count = Number(r.count);
    if (!Number.isFinite(size_ft) || size_ft <= 0 || !Number.isInteger(count) || count <= 0) throw new Error("Invalid claimed sheet breakdown.");
    return { size_ft, count };
  });
  return { built_sheet_id: id, claimed_breakdown };
}
