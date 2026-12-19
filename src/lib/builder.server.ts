import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { composeBuiltSheet, validateBuiltRows, type BuiltRow } from "./builder-core";
import { priceBreakdown, type PricingRow, UNREADABLE_SIZE_MSG } from "./pricing-core";

// Narrow contract for the two new tables; generated types remain platform-owned.
// This also lets the code be checked while the Cloud migration is unavailable.
type SheetRow = { id: string; created_at: string };
type StoredRow = BuiltRow & { id: string; built_sheet_id: string; sort_order: number };
type BuilderDatabase = { public: Omit<Database["public"], "Tables"> & { Tables: Database["public"]["Tables"] & {
  built_sheets: { Row: SheetRow; Insert: { id?: string; created_at?: string }; Update: Partial<SheetRow>; Relationships: [] };
  built_sheet_rows: { Row: StoredRow; Insert: Omit<StoredRow, "id"> & { id?: string }; Update: Partial<StoredRow>; Relationships: [] };
} } };
async function clients() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { admin: supabaseAdmin, built: supabaseAdmin as unknown as SupabaseClient<BuilderDatabase> };
}

export async function resolveBuiltSheet(input: BuiltRow[], currentPricing?: PricingRow[]) {
  const rows = validateBuiltRows(input);
  const { admin } = await clients();
  const ids = [...new Set(rows.map(r => r.upload_id))];
  const { data: uploads, error } = await admin.from("uploads").select("id, width_px, height_px, width_in, height_in").in("id", ids);
  if (error) throw new Error("Artwork could not be loaded. Please try again.");
  if (!uploads || uploads.length !== ids.length || uploads.some(u => !(
    (Number(u.width_px) > 0 && Number(u.height_px) > 0) || (Number(u.width_in) > 0 && Number(u.height_in) > 0)
  ))) throw new Error(UNREADABLE_SIZE_MSG);
  let pricing = currentPricing;
  if (!pricing) {
    const { data, error: pricingError } = await admin.from("pricing_config").select("size_ft, price, per_sqft").eq("active", true).order("sort_order");
    if (pricingError) throw new Error("Prices could not be loaded. Please try again.");
    pricing = (data ?? []).map(r => ({ size_ft: Number(r.size_ft), price: Number(r.price), per_sqft: Number(r.per_sqft) }));
  }
  if (!pricing.length) throw new Error("Pricing is unavailable. Please try again later.");
  const composed = composeBuiltSheet(rows);
  const priced = priceBreakdown(composed.breakdown, pricing);
  return { ...composed, ...priced };
}

export async function loadBuiltSheetRows(id: string): Promise<BuiltRow[]> {
  const { built } = await clients();
  const { data, error } = await built.from("built_sheet_rows").select("upload_id, qty, width_in, height_in").eq("built_sheet_id", id).order("sort_order");
  if (error) throw new Error("This built sheet could not be loaded. Please try again.");
  return validateBuiltRows(data);
}

export async function saveBuiltSheetRows(input: BuiltRow[]) {
  const rows = validateBuiltRows(input);
  const quote = await resolveBuiltSheet(rows);
  const { built } = await clients();
  const id = crypto.randomUUID();
  const { error: sheetError } = await built.from("built_sheets").insert({ id });
  if (sheetError) throw new Error("The built sheet could not be saved. Please try again.");
  const { error: rowError } = await built.from("built_sheet_rows").insert(rows.map((r, sort_order) => ({ ...r, built_sheet_id: id, sort_order })));
  if (rowError) {
    await built.from("built_sheets").delete().eq("id", id);
    throw new Error("The built sheet could not be saved. Please try again.");
  }
  return { built_sheet_id: id, quote };
}
