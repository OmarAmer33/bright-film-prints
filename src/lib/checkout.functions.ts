import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  buildQuote,
  computeSheet,
  computeWholesalerSheet,
  normalizeBreakdown,
  breakdownsEqual,
  describeBreakdown,
  type PricingRow,
  type SheetBreakdownLine,
} from "./pricing-core";
import { resolveSheetLengthIn } from "./sheet-length.server";
import { GUEST_EMAIL_PLACEHOLDER } from "./order-constants";
import { validateWizardCheckout } from "./builder-core";

// ---------------- Input validation ----------------
// One item = one print job. Server reprices each job ONCE from its dimensions.
// `claimed_breakdown` is what the client thinks it should pay for; the server
// compares its own recomputed normalized breakdown and rejects mismatches.
export type CheckoutLineInput = {
  source: "upload" | "builder";
  built_sheet_id?: string;
  design_w?: number;
  design_h?: number;
  job_qty?: number;
  upload_id?: string;
  claimed_breakdown?: SheetBreakdownLine[];
};

export type CheckoutInput = {
  items: CheckoutLineInput[];
  email?: string;
  is_rush?: boolean;
  redeem_requested?: number;
};

function numOrUndef(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function validateClaimedBreakdown(v: unknown): SheetBreakdownLine[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: SheetBreakdownLine[] = [];
  for (const raw of v.slice(0, 50)) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const size_ft = Number(o.size_ft);
    const count = Math.floor(Number(o.count));
    if (Number.isFinite(size_ft) && size_ft > 0 && Number.isFinite(count) && count > 0) {
      out.push({ size_ft, count });
    }
  }
  return out.length ? out : undefined;
}

function validateCheckoutInput(raw: unknown): CheckoutInput {
  const r = (raw ?? {}) as Record<string, unknown>;
  const itemsRaw = Array.isArray(r.items) ? r.items : [];
  const items: CheckoutLineInput[] = itemsRaw.slice(0, 50).map((it) => {
    const o = (it ?? {}) as Record<string, unknown>;
    const source = o.source === "builder" ? "builder" : "upload";
    if (Object.prototype.hasOwnProperty.call(o, "built_sheet_id")) {
      return { source: "builder" as const, ...validateWizardCheckout(o) };
    }
    return {
      source,
      design_w: numOrUndef(o.design_w),
      design_h: numOrUndef(o.design_h),
      job_qty: numOrUndef(o.job_qty),
      upload_id: typeof o.upload_id === "string" ? o.upload_id : undefined,
      claimed_breakdown: validateClaimedBreakdown(o.claimed_breakdown),
    };
  });
  const email = typeof r.email === "string" && r.email.includes("@") ? r.email.trim() : undefined;
  const is_rush = Boolean(r.is_rush);
  const redeemRaw = numOrUndef(r.redeem_requested);
  const redeem_requested = redeemRaw !== undefined && redeemRaw > 0 ? redeemRaw : undefined;
  return { items, email, is_rush, redeem_requested };
}

// ---------------- Server publishable client (public reads) ----------------
function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

export type CreateCheckoutResult = {
  url: string;
  view_token: string;
};

// Resolve the logged-in customer, if any. NEVER throws — guests get null.
async function resolveCustomerIdFromAuth(): Promise<string | null> {
  try {
    const req = getRequest();
    const auth = req.headers.get("authorization");
    if (!auth || !auth.startsWith("Bearer ")) return null;
    const token = auth.slice("Bearer ".length).trim();
    if (token.split(".").length !== 3) return null;

    const pub = publicClient();
    const { data: claimsRes, error: claimsErr } = await pub.auth.getClaims(token);
    if (claimsErr || !claimsRes?.claims?.sub) return null;
    const sub = claimsRes.claims.sub as string;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("customers")
      .select("id")
      .eq("auth_user_id", sub)
      .maybeSingle();
    return row?.id ?? null;
  } catch {
    return null;
  }
}

// ---------------- The function ----------------
export const createCheckout = createServerFn({ method: "POST" })
  .inputValidator(validateCheckoutInput)
  .handler(async ({ data }): Promise<CreateCheckoutResult> => {
    if (!data.items.length) {
      throw new Error("Cart is empty");
    }

    const supabasePub = publicClient();

    // Load pricing + settings fresh from DB.
    const [pricingRes, settingsRes] = await Promise.all([
      supabasePub
        .from("pricing_config")
        .select("size_ft, price, per_sqft")
        .eq("active", true)
        .order("sort_order", { ascending: true }),
      supabasePub
        .from("settings")
        .select("key, value")
        .in("key", ["free_ship_threshold", "standard_ship_fee", "rush_fee"]),
    ]);
    if (pricingRes.error) throw pricingRes.error;
    if (settingsRes.error) throw settingsRes.error;

    const pricing: PricingRow[] = (pricingRes.data ?? []).map((r) => ({
      size_ft: Number(r.size_ft),
      price: Number(r.price),
      per_sqft: Number(r.per_sqft),
    }));
    const settingsMap = new Map<string, unknown>(
      (settingsRes.data ?? []).map((r) => [r.key, r.value]),
    );
    const num = (v: unknown, d: number) => {
      if (typeof v === "number") return v;
      if (typeof v === "string") return Number(v) || d;
      return d;
    };
    const free_ship_threshold = num(settingsMap.get("free_ship_threshold"), 75);
    const standard_ship_fee = num(settingsMap.get("standard_ship_fee"), 6.99);
    const rush_fee = num(settingsMap.get("rush_fee"), 19.99);

    // ---- Reprice every JOB once server-side; reject tampering loudly ----
    type ResolvedJob = {
      source: "upload" | "builder";
      job_qty: number;
      design_w: number | null;
      design_h: number | null;
      length_in: number;
      per_piece: number;
      upload_id: string | null;
      line_total: number;
      built_sheet_id: string | null;
      built_summary: string | null;
      sheets: { size_ft: number; count: number; unit_price: number; line_total: number }[];
    };

    const jobs: ResolvedJob[] = [];

    for (const [idx, item] of data.items.entries()) {
      let comp;
      let jobQty = 1;
      let builtSummary: string | null = null;
      const isWholesaler =
        item.upload_id && !item.design_w && !item.design_h;

      if (item.built_sheet_id) {
        const { loadBuiltSheetRows, resolveBuiltSheet } = await import("./builder.server");
        const built = await resolveBuiltSheet(await loadBuiltSheetRows(item.built_sheet_id), pricing);
        jobQty = built.piece_count;
        builtSummary = `Built sheet · ${built.design_count} designs · ${built.piece_count} pieces`;
        comp = { per_row: 0, rows: 0, length_in: built.total_length_in, breakdown: built.breakdown, over_width: false };
      } else if (isWholesaler) {
        comp = computeWholesalerSheet({
          length_in: await resolveSheetLengthIn(item.upload_id!),
        });
      } else {
        jobQty = Math.max(1, Math.floor(item.job_qty ?? 0));
        comp = computeSheet({
          design_w: item.design_w ?? 0,
          design_h: item.design_h ?? 0,
          qty: jobQty,
        });
        if (comp.over_width) {
          throw new Error(`Item ${idx + 1}: design exceeds 22" film width`);
        }
        if (!item.design_w || !item.design_h || jobQty <= 0) {
          throw new Error(`Item ${idx + 1}: missing dimensions or quantity`);
        }
      }

      const quote = buildQuote(comp, pricing, jobQty);
      const computedNorm = normalizeBreakdown(quote.breakdown);

      // ---- Tampering check: claimed_breakdown must match recomputed ----
      if (item.claimed_breakdown) {
        if (!breakdownsEqual(item.claimed_breakdown, computedNorm)) {
          throw new Error(
            `Item ${idx + 1}: claimed sheet breakdown does not match computed. ` +
              `Claimed [${describeBreakdown(item.claimed_breakdown)}] vs computed [${describeBreakdown(computedNorm)}]`,
          );
        }
      }

      if (!quote.lines.length) {
        throw new Error(`Item ${idx + 1}: could not price this job`);
      }

      jobs.push({
        source: item.built_sheet_id ? "builder" : item.source,
        built_sheet_id: item.built_sheet_id ?? null,
        built_summary: builtSummary,
        job_qty: jobQty,
        design_w: item.design_w ?? null,
        design_h: item.design_h ?? null,
        length_in: comp.length_in,
        per_piece: quote.per_piece,
        upload_id: item.upload_id ?? null,
        line_total: quote.subtotal,
        sheets: quote.lines.map((l) => ({
          size_ft: l.size_ft,
          count: l.count,
          unit_price: l.unit_price,
          line_total: l.line_total,
        })),
      });
    }

    if (!jobs.length) {
      throw new Error("Could not price any items");
    }

    const subtotal = Number(jobs.reduce((s, j) => s + j.line_total, 0).toFixed(2));
    const shipping_fee = subtotal >= free_ship_threshold ? 0 : standard_ship_fee;
    const rushFeeApplied = data.is_rush ? rush_fee : 0;
    const total = Number((subtotal + shipping_fee + rushFeeApplied).toFixed(2));

    // ---- Insert order + items (service role) ----
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const resolvedCustomerId = await resolveCustomerIdFromAuth();

    let customerEmail: string | null = null;
    if (!data.email && resolvedCustomerId) {
      const { data: custRow } = await supabaseAdmin
        .from("customers")
        .select("email")
        .eq("id", resolvedCustomerId)
        .maybeSingle();
      customerEmail = custRow?.email ?? null;
    }

    const { data: orderRow, error: orderErr } = await supabaseAdmin
      .from("orders")
      .insert({
        email: data.email ?? customerEmail ?? GUEST_EMAIL_PLACEHOLDER,
        status: "new",
        subtotal,
        shipping_fee,
        rush_fee: rushFeeApplied,
        tax: 0, // populated by webhook on paid
        total,
        is_rush: Boolean(data.is_rush),
        customer_id: resolvedCustomerId,
      })
      .select("id, view_token")
      .single();
    if (orderErr || !orderRow) throw orderErr ?? new Error("Order insert failed");

    // One order_items row per resolved sheet tier per job.
    const itemsRows = jobs.flatMap((j) =>
      j.sheets.map((s) => ({
        order_id: orderRow.id,
        source: j.source,
        size_ft: s.size_ft,
        quantity: s.count,
        unit_price: s.unit_price,
        line_total: s.line_total,
        builder_project_ref: j.built_sheet_id,
        notes: j.built_summary ?? (
          j.design_w && j.design_h
            ? `${j.job_qty} pieces · ${j.design_w}×${j.design_h}" · ~$${j.per_piece.toFixed(2)}/pc${j.upload_id ? ` · upload:${j.upload_id}` : ""}`
            : `${j.length_in.toFixed(0)}" wholesaler sheet${j.upload_id ? ` · upload:${j.upload_id}` : ""}`),
      })),
    );

    const { error: itemsErr } = await supabaseAdmin.from("order_items").insert(itemsRows);
    if (itemsErr) throw itemsErr;

    // ---- Create Stripe Checkout Session ----
    const { getStripe } = await import("@/lib/stripe.server");
    const stripe = getStripe();

    const origin =
      (process.env.PUBLIC_SITE_URL as string | undefined) ??
      "https://bright-film-prints.lovable.app";

    const totalSheets = jobs.reduce(
      (s, j) => s + j.sheets.reduce((ss, sh) => ss + sh.count, 0),
      0,
    );

    // ---- Optional rewards redemption (logged-in only; server authoritative) ----
    let redeemAmount = 0;
    let couponId: string | null = null;
    if (resolvedCustomerId && data.redeem_requested && data.redeem_requested > 0) {
      const { data: balRow } = await supabaseAdmin
        .from("customers")
        .select("rewards_balance")
        .eq("id", resolvedCustomerId)
        .maybeSingle();
      const bal = Number(balRow?.rewards_balance ?? 0);
      const candidate = Math.min(data.redeem_requested, bal, total - 0.5);
      const redeem = Number(candidate.toFixed(2));
      if (redeem >= 0.01) {
        const coupon = await stripe.coupons.create({
          amount_off: Math.round(redeem * 100),
          currency: "usd",
          duration: "once",
          max_redemptions: 1,
          name: "Bright rewards",
        });
        redeemAmount = redeem;
        couponId = coupon.id;
      }
    }

    const sessionMetadata: Record<string, string> = {
      order_id: orderRow.id,
      view_token: orderRow.view_token,
    };
    if (redeemAmount > 0) {
      sessionMetadata.rewards_redeemed = String(redeemAmount);
    }

    // Prefill Stripe with an address we already hold; never send the placeholder.
    const stripePrefillEmail =
      [data.email, customerEmail].find((e) => e && e !== GUEST_EMAIL_PLACEHOLDER) ?? undefined;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: stripePrefillEmail,
      // Single combined line item to avoid per-line tax rounding mismatch
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: Math.round(total * 100),
            product_data: {
              name: `Bright Transfers gang sheets — ${totalSheets} sheet${totalSheets === 1 ? "" : "s"}`,
              description: jobs
                .flatMap((j) =>
                  j.sheets.map((s) => `${s.count}× ${s.size_ft}ft @ $${s.unit_price.toFixed(2)}`),
                )
                .join(" · "),
            },
          },
        },
      ],
      automatic_tax: { enabled: true },
      shipping_address_collection: { allowed_countries: ["US"] },
      ...(couponId ? { discounts: [{ coupon: couponId }] } : {}),
      metadata: sessionMetadata,
      success_url: `${origin}/orders/${orderRow.view_token}?checkout=success`,
      cancel_url: `${origin}/cart?checkout=cancel`,
    });

    if (!session.url) {
      throw new Error("Stripe session created without a URL");
    }

    await supabaseAdmin
      .from("orders")
      .update({ stripe_checkout_session_id: session.id })
      .eq("id", orderRow.id);

    return { url: session.url, view_token: orderRow.view_token };
  });
