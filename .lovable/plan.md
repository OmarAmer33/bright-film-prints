# Guided gang sheet builder ("wizard") — Phase A

## Summary

A new route `/builder` with three steps (designs, sizes and quantities, result). The customer's choices are saved server-side as an immutable "built sheet"; the cart holds only its id. Quote and checkout both price it through one shared function built on the existing `pricing-core.ts` helpers, unchanged. No dependency changes. `/upload`, `/build`, `DropZone.tsx` and `pricing-core.ts` are not edited.

## Flow

```text
Step 1 designs      POST /api/uploads/upload (existing, unchanged) once per file
Step 2 sizes/qty    client-only: rows, aspect lock, DPI badge, 300-DPI guidance
Step 3 result       quoteBuiltSheet(rows)  -> layout, breakdown, prices, advisor
Add to cart         saveBuiltSheet(rows)   -> built_sheet_id + same quote
Checkout            createCheckout({ built_sheet_id, claimed_breakdown })
                    -> server loads stored rows, recomputes, compares, charges
```

## Data model (schema change: yes, two new tables)

`public.built_sheets`
- `id uuid` primary key, default `gen_random_uuid()`
- `created_at timestamptz` not null, default `now()`

`public.built_sheet_rows`
- `id uuid` primary key, default `gen_random_uuid()`
- `built_sheet_id uuid` not null, references `built_sheets(id)` on delete cascade
- `upload_id uuid` not null, references `uploads(id)`
- `qty integer` not null
- `width_in numeric` not null
- `height_in numeric` not null
- `sort_order integer` not null
- indexes on `built_sheet_id` and `upload_id`

Row-level security enabled on both with no policies, so only server code (service role) can read or write, the same pattern as `webhook_events`. Guests have no identity to write a policy against. Rows are never updated: editing in the wizard and re-adding creates a new sheet. No length, sheet count, breakdown or price is stored in these tables.

No existing table or column changes. `order_items.builder_project_ref` (already exists, currently unused) will hold the `built_sheet_id` on each order row for this path.

## Server computation

New pure file `src/lib/builder-core.ts`, one function `composeBuiltSheet(rows)`:

1. For each row call `computeSheet({ design_w: width_in, design_h: height_in, qty })`.
2. Reject the whole sheet if any row returns `over_width` or `length_in <= 0`. Without this an over-wide or zero-size row would add 0 inches and ride free.
3. `total = sum(length_in)`.
4. `breakdownForLength(total)` once, on the sum.
5. Advisor: `paid = sum(size_ft * 12 * count)`, `slack = paid - total`. Take the row with the largest `qty` (first wins a tie); `extra_rows = floor(slack / (height_in + GAP))`, `extra_pieces = extra_rows * per_row`. Return the advisor only when `extra_rows >= 1`, otherwise null.
6. Return per-row layout (`per_row`, `rows`, `length_in`, start offset), `total_length_in`, breakdown, advisor.

New `src/lib/builder.server.ts`:
- `validateBuiltRows(raw)`: keeps only `upload_id`, `qty`, `width_in`, `height_in`; everything else in the payload is dropped. Limits: 1–20 designs, 1–50 rows, qty integer 1–100,000, width > 0 and <= `USABLE_WIDTH`, height > 0.
- `resolveBuiltSheet(rows)`: loads each `uploads` row with the admin client and fails closed with `UNREADABLE_SIZE_MSG` if a row is missing or has no readable size; computes DPI server-side; loads `pricing_config`; runs `composeBuiltSheet` then `priceBreakdown`.
- `loadBuiltSheetRows(id)`: reads stored rows in `sort_order`.

New `src/lib/builder.functions.ts`:
- `quoteBuiltSheet` (POST): validate, resolve, return the quote. Nothing stored.
- `saveBuiltSheet` (POST): validate, resolve, insert sheet and rows, return `built_sheet_id` plus the quote.

## Checkout: discriminator and tamper guard

`CheckoutLineInput` gains one optional field, `built_sheet_id`. In the job loop of `checkout.functions.ts` a new branch runs first:

```text
built_sheet_id present            -> wizard path
else upload_id and no design w/h  -> wholesaler path (existing line, unchanged)
else                              -> DIY path (existing, unchanged)
```

- Existing carts never send `built_sheet_id`, so both existing branches see exactly the inputs they see today.
- An item with `built_sheet_id` plus any of `upload_id`, `design_w`, `design_h`, `job_qty` is rejected as malformed rather than guessed at.
- Wizard path: load stored rows, `resolveBuiltSheet`, wrap the summed length in a `SheetComputation` and pass it to the existing `buildQuote`, so everything after it in the loop (normalized breakdown, `breakdownsEqual` against `claimed_breakdown`, `ResolvedJob`, totals, Stripe line) is the existing code.
- The guard is the same `breakdownsEqual` check with the same error text. For the wizard path `claimed_breakdown` is required; a missing one is rejected. Today's two paths skip the comparison when it is absent, and that stays as it is.
- Order rows: one per sheet tier as today, `source: "builder"`, `builder_project_ref = built_sheet_id`, notes like `Built sheet · 3 designs · 45 pieces`.

## Cart

- `src/lib/cart-store.ts`: `kind` gains `"built"`; new optional fields `built_sheet_id`, `design_count`, `piece_count`. Additive, so the `bt-cart-v2` key is not bumped and existing carts keep working.
- `src/routes/cart.tsx`: add `built_sheet_id` to the per-item payload; show "N designs · M pieces" on built lines. Nothing else.

## Wizard UI

- `src/routes/builder.tsx`: route, head meta, step state held in memory. Prices come only from the server quote.
- `src/components/builder/DesignUploader.tsx`: multi-file picker/drop area posting each file to the existing endpoint. Files whose size cannot be read are refused at this step.
- `src/components/builder/SizeRows.tsx`: per design, rows of qty / width / height, add and remove row, aspect lock on by default with an unlock toggle, DPI badge (`width_px / width_in`: 300+ good; 150–299 "may print soft"; below 150 "likely to print poorly"), and "prints well up to X inches wide" from `width_px / 300`.
- `src/components/builder/SheetPreview.tsx`: SVG of the 22-inch strip drawn from the server layout, thumbnails in each cell, unused paid film shaded. Drawn cells are capped for very large quantities with a "+N more rows" marker.
- `src/components/builder/ResultPanel.tsx`: `describeBreakdown` line, each sheet's price, total, the single advisor line, Add to cart.

## Admin

`src/lib/admin.orders.functions.ts` and `src/routes/admin_.orders.$id.tsx`: for order rows with `builder_project_ref`, load the stored rows and list each design with its file link, size and quantity. The current code finds one file per row from an `upload:<id>` note, which cannot describe a multi-design sheet. Without this the shop cannot see what to print.

## Files

Add:
- `src/routes/builder.tsx`
- `src/components/builder/DesignUploader.tsx`, `SizeRows.tsx`, `SheetPreview.tsx`, `ResultPanel.tsx`
- `src/lib/builder-core.ts`, `src/lib/builder.server.ts`, `src/lib/builder.functions.ts`
- `src/lib/builder-core.test.ts`
- one migration (the two tables above)

Modify:
- `src/lib/checkout.functions.ts` (validator field, one new branch, order row fields)
- `src/lib/cart-store.ts`, `src/routes/cart.tsx`
- `src/lib/admin.orders.functions.ts`, `src/routes/admin_.orders.$id.tsx`

Regenerated by the platform: `src/integrations/supabase/types.ts`, `src/routeTree.gen.ts`.

Not touched: `pricing-core.ts`, `pricing.functions.ts`, `sheet-length.server.ts`, `upload.tsx`, `build.tsx`, `DropZone.tsx`, `api/uploads.upload.ts`, the Stripe webhook, `email.server.ts`, `__root.tsx`, `package.json`, `bun.lock`.

## Verification

- Unit tests for `composeBuiltSheet`: sum-before-breakdown (two rows that share one sheet), over-width rejection, advisor shown and hidden, the multi-sheet case. The project has no test script or test package; these would run with bun's built-in runner, which needs no package change. If that does not work here I will stop and report rather than add anything.
- Checkout called with a wrong `claimed_breakdown`, with none, and with mixed fields: all three rejected.
- A wholesaler and a DIY cart line checked through to the Stripe redirect to confirm both existing paths behave as before.
- Browser run of the three steps at 390 and 1366 wide.

## Risks and open points

1. **No print-ready file is produced.** The preview is a schematic. Compositing a real 22-inch-wide file at print resolution needs an imaging package, which the no-dependency rule excludes. In this phase the shop lays the sheet out from the admin list. If Phase A must output a print file, that needs a decision before build.
2. **"Derived from the uploads rows".** With the aspect lock removable, width and height are customer inputs by design, so the price depends on the uploads only in that each must exist and be readable. The server does not force sizes to match the file's proportions. Say so if it should.
3. **"Largest-quantity design".** A design can have several rows with different heights, and the formula needs one height and one `per_row`. I read it as the single row with the largest qty. The alternative is the design with the largest total qty, using its largest-qty row.
4. **Advisor is conservative.** It ignores empty cells in a partly filled last row, exactly as the formula is written.
5. **Sheet boundaries.** Summing and then splitting at 30 ft can leave a row straddling two sheets on paper. The existing DIY path has the same property. A piece taller than 30 ft is not rejected by `computeSheet`; I propose rejecting height above 360 inches in the wizard validator.
6. **PDF designs** have inches but no pixels, so `width_px / width_in` cannot be computed. Proposed: no DPI badge, a neutral "PDF, resolution not checked" note, default size taken from the file.
7. **DPI wording differs from `/upload`**, whose badge calls 150–299 "Should print well". The wizard uses the wording specified here; `/upload` stays as it is.
8. **Abandoned sheets** stay in the two tables when a cart is never checked out. Small rows, no cleanup job in this phase. The `upload_id` foreign key also means a future test-data cleanup must delete built sheet rows before their uploads.
9. **Refreshing the wizard loses progress**, since step state is in memory.
10. **Entry points.** No links to `/builder` are added on the home page or header in this plan; it is reachable by URL until you say where it should be linked.

## Optional ideas

- `built_sheets.customer_id` to show past builds on the account page.
- Keep wizard progress across a refresh.
