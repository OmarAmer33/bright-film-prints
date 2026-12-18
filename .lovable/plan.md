# Guided gang sheet builder ("wizard") — Phase A

## Summary

A new route `/builder` (verified free, see Decisions) with three steps (designs, sizes and quantities, result). The customer's choices are saved server-side as an immutable "built sheet"; the cart holds only its id. Quote and checkout both price it through one shared function built on the existing `pricing-core.ts` helpers, unchanged. No dependency changes.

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

Row-level security enabled on both with no policies, so only server code (service role) can read or write, the same pattern as `webhook_events`. Rows are never updated: editing in the wizard and re-adding creates a new sheet. No length, sheet count, breakdown or price is stored in these tables.

No existing table or column changes. `order_items.builder_project_ref` (already exists, currently unused) will hold the `built_sheet_id` on each order row for this path.

## Server computation

New pure file `src/lib/builder-core.ts`, one function `composeBuiltSheet(rows)`:

1. For each row call `computeSheet({ design_w: width_in, design_h: height_in, qty })`.
2. Reject the whole sheet if any row returns `over_width` or `length_in <= 0`, or has `height_in > 360`. Without this an over-wide or zero-size row would add 0 inches and ride free.
   These checks live inside `composeBuiltSheet`, so they run on every call: at quote, at save, and at checkout against the stored rows.
3. `total = sum(length_in)`.
4. `breakdownForLength(total)` once, on the sum.
5. Advisor: `paid = sum(size_ft * 12 * count)`, `slack = paid - total`. Take the single size row with the largest `qty`, first wins a tie (confirmed reading); `extra_rows = floor(slack / (height_in + GAP))`, `extra_pieces = extra_rows * per_row`. Return the advisor only when `extra_rows >= 1`, otherwise null.
6. Return per-row layout (`per_row`, `rows`, `length_in`, start offset), `total_length_in`, breakdown, advisor.

New `src/lib/builder.server.ts`:
- `validateBuiltRows(raw)`: keeps only `upload_id`, `qty`, `width_in`, `height_in`; everything else in the payload is dropped. Limits: 1–20 designs, 1–50 rows, qty integer 1–100,000, width > 0 and <= `USABLE_WIDTH`, height > 0 and <= 360.
- `resolveBuiltSheet(rows)`: loads each `uploads` row with the admin client and fails closed with `UNREADABLE_SIZE_MSG` if a row is missing or has no readable size; computes DPI server-side; loads `pricing_config`; runs `composeBuiltSheet` then `priceBreakdown`.
- `loadBuiltSheetRows(id)`: reads stored rows in `sort_order`. Checkout passes them through `validateBuiltRows` and `resolveBuiltSheet` again, the same two functions the quote uses, so a stored row is never trusted more than a fresh one.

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

- Existing carts never send `built_sheet_id`, so both existing branches see today's inputs.
- An item with `built_sheet_id` plus any of `upload_id`, `design_w`, `design_h`, `job_qty` is rejected as malformed rather than guessed at.
- Wizard path: load stored rows, re-validate, `resolveBuiltSheet`, wrap the summed length in a `SheetComputation` and pass it to the existing `buildQuote`, so everything after it in the loop (normalized breakdown, `breakdownsEqual` against `claimed_breakdown`, `ResolvedJob`, totals, Stripe line) is the existing code.
- The guard is the same `breakdownsEqual` check with the same error text. For the wizard path `claimed_breakdown` is required; a missing one is rejected. Today's two paths skip the comparison when it is absent, and that stays as it is.
- Order rows: one per sheet tier as today, `source: "builder"`, `builder_project_ref = built_sheet_id`, notes like `Built sheet · 3 designs · 45 pieces`.

## Cart

- `src/lib/cart-store.ts`: `kind` gains `"built"`; new optional fields `built_sheet_id`, `design_count`, `piece_count`. Additive, so the `bt-cart-v2` key is not bumped and existing carts keep working.
- `src/routes/cart.tsx`: add `built_sheet_id` to the per-item payload; show "N designs · M pieces" on built lines.

## Wizard UI

- `src/routes/builder.tsx`: route, head meta, step state held in memory. Prices come only from the server quote.
- `src/components/builder/DesignUploader.tsx`: multi-file picker/drop area posting each file to the existing endpoint. Files whose size cannot be read are refused at this step.
- `src/components/builder/SizeRows.tsx`: per design, rows of qty / width / height, add and remove row, aspect lock on by default with an unlock toggle, the shared DPI badge fed `width_px / width_in`, and "prints well up to X inches wide" from `width_px / 300`. When unlocked and width/height differs from the file's own ratio by more than 2%, a warning that the art will be stretched; it never blocks. PDF designs get no badge, a neutral "PDF — resolution not checked" note, and a default size from the file's inches.
- `src/components/builder/SheetPreview.tsx`: SVG of the 22-inch strip drawn from the server layout, thumbnails in each cell, unused paid film shaded. Drawn cells are capped for very large quantities.
- `src/components/builder/ResultPanel.tsx`: `describeBreakdown` line, each sheet's price, total, the single advisor line, Add to cart.

## Shared DPI badge (one vocabulary)

New `src/components/upload/DpiBadge.tsx`: 300+ good; 150–299 "may print soft"; below 150 "likely to print poorly". Used by the wizard and by `/upload`.

In `src/routes/upload.tsx` the only edits are: delete the local `DpiBadge` function (lines 556–591) and import the shared one; the call on line 541 stays as written. The "Sharpen this?" link shown below 150 is kept, as an option of the shared badge that `/upload` turns on. Nothing else in that file changes.

One thing outside that exception: the gang sheet hint on lines 415–416 has its own inline "~N DPI" sentence with a below-150 note. It is not the badge, so this plan leaves it; say if it should adopt the same wording.

## Admin

`src/lib/admin.orders.functions.ts` and `src/routes/admin_.orders.$id.tsx`: for order rows with `builder_project_ref`, load the stored rows and show a layout table, one line per size row: thumbnail, width × height in inches, quantity, pieces across, number of rows, and a direct file link. Pieces across and rows come from `composeBuiltSheet` on the stored rows, not from saved numbers. Thumbnails are signed image links; PDFs show a file icon. No print file is generated or scaffolded. The current code finds one file per row from an `upload:<id>` note, which cannot describe a multi-design sheet. Without this the shop cannot see what to print.

## Files

Add:
- `src/routes/builder.tsx`
- `src/components/builder/DesignUploader.tsx`, `SizeRows.tsx`, `SheetPreview.tsx`, `ResultPanel.tsx`
- `src/components/upload/DpiBadge.tsx`
- `src/lib/builder-core.ts`, `src/lib/builder.server.ts`, `src/lib/builder.functions.ts`
- `src/lib/builder-core.test.ts`
- one migration (the two tables above)

Modify:
- `src/lib/checkout.functions.ts` (validator field, one new branch, order row fields)
- `src/lib/cart-store.ts`, `src/routes/cart.tsx`
- `src/lib/admin.orders.functions.ts`, `src/routes/admin_.orders.$id.tsx`
- `src/routes/upload.tsx` (badge swap only)

Not touched: `pricing-core.ts`, `pricing.functions.ts`, `build.tsx`, `SiteHeader.tsx`, `index.tsx`, `DropZone.tsx`, `api/uploads.upload.ts`, the Stripe webhook, `__root.tsx`, `package.json`, `bun.lock`.

## Verification

- Unit tests for `composeBuiltSheet`: sum-before-breakdown (two rows that share one sheet), over-width, zero-size and over-360 rejection, advisor shown and hidden, the multi-sheet case. The project has no test script or test package; these would run with bun's built-in runner, which needs no package change. If that fails I stop and report.
- Checkout called with a wrong `claimed_breakdown`, with none, and with mixed fields: all three rejected.
- A wholesaler and a DIY cart line checked through to the Stripe redirect to confirm both existing paths behave as before.
- Browser run of the three steps at 390 and 1366 wide.
- `/upload` re-checked in the browser after the badge swap: both modes, upload, badge at each of the three levels, add to cart.

## Decisions recorded

- **Route: `/builder`.** Correction to the review note: the path taken by a redirect is `/build`, not `/builder`. Verified three ways today: `src/routes/` has `build.tsx` and no `builder.tsx`; `routeTree.gen.ts` registers `/build` only; on the running app `/build` answers 307 to `/upload?mode=wholesaler` while `/builder` and `/sheet-builder` both answer 404. If the one-letter difference from `/build` is unwelcome, `/sheet-builder` is equally free; the plan uses `/builder` unless told otherwise.
- **Unlinked on purpose.** No header or home page links. The route is verified by URL on the published build first and linked in a separate change.
- **No print file.** The shop lays out from the admin table, as it already works from customer artwork on every path.
- **Aspect ratio stays unlockable.** Price follows the stated size; the 2% warning is about print quality only.
- **Refresh loses wizard progress.** Accepted for this phase.
- **Advisor is conservative.** It ignores empty cells in a partly filled last row, as the formula is written.

## Pricing changes between add-to-cart and checkout

Same behaviour as the existing paths, not new. Today a cart line stores `line_total` when it is added, `createCheckout` reloads `pricing_config` and prices from it, and the guard compares sheet sizes and counts only. So after a price change the cart can show the old total while Stripe charges the current one, with no rejection. The wizard path does exactly the same: the stored rows hold no price, checkout prices them fresh, and the cart's displayed total can be stale in the same way. Stripe's page always shows the amount actually charged.

## Notes for later

- **Launch test-data sweep:** delete `built_sheet_rows` (or their `built_sheets`, which cascades) before `uploads`. The `upload_id` foreign key restricts deleting an upload that a built sheet still references.
- Sheets saved to a cart that is never checked out stay in the two tables; no cleanup job in this phase.
- Summing then splitting at 30 ft can leave a row straddling two sheets on paper. The existing DIY path has the same property.
