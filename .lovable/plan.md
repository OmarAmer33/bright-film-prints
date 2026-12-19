# Fix four /builder defects found in production

## What I observed before planning

Nothing in the project was changed. The experiments ran on a throwaway copy under /tmp.

- Published logs are readable from here. The last hour shows four `POST /api/uploads/upload → 200` lines (19:53:45, 19:57:24, 19:57:25, 19:57:25) and no error line, which is what the silent catch would produce.
- The database has one PDF upload from today, `32a14523-899a-49b1-9d1e-27ad7469234a` (19:57:26), with all four size columns empty. The PDF rows from 28 Aug carry real sizes; the conversation does not record whether those went through the preview or the published site.
- pdf-lib itself runs under workerd. A bare worker with pdf-lib 1.17.1 read three sample PDFs correctly (22 × 60 in, with and without object streams, and 55 × 500 in with UserUnit).
- The app's own production build does not. I built a copy with the catch made to log, ran that build under workerd and uploaded the same PDFs. Every one failed before any parsing, with:

  `TypeError: Cannot destructure property '__extends' of '__toESM(...).default' as it is undefined.`

- Cause, read from the built file: pdf-lib's `es/` build imports `tslib`, which resolves to tslib 1.14.1's `modules/index.js`, which does `import tslib from '../tslib.js'`. `tslib.js` marks its exports `__esModule`, and the production bundler's interop then yields no `default`. The pdf-lib chunk throws as it loads, so every PDF fails whatever its content. The dev server runs on Node, where that import works, which is why it never showed in preview.
- Two import paths avoid it with no package change. In the same copy, rebuilt and run under workerd:
  - `import("pdf-lib/cjs/index.js")` → sample PDFs read as 22 × 60 and 55 × 500; a corrupt PDF logged a real parse error and returned null. Typecheck passes (types ship beside it). Also loads under Node and bun.
  - `import("pdf-lib/dist/pdf-lib.esm.js")` → same results, but fails typecheck (no type file).

Not observed: the fix on the published site, and your `testsheet.pdf` itself (I cannot fetch stored files from here).

## Defect 1 — PDFs

Recommendation: fix, do not remove PDF. The library works in the production runtime; only the way the build packages one of its entry points is broken, and one changed import path fixes it. No change to package.json, bun.lock or vite.config.ts.

`src/lib/image-dims.server.ts`, `readPdfDims` only:

1. Change the dynamic import to `await import("pdf-lib/cjs/index.js")`, with a comment explaining why the bare `"pdf-lib"` specifier must not be used (tslib interop failure in the production bundle).
2. Replace the silent `catch { return null; }` with `catch (err) { console.error("[upload] readPdfDims failed", err); return null; }`. The never-throws contract stays. No file bytes or names are logged.
3. Also log, at `console.warn`, the two quiet `return null` branches (no first page, zero MediaBox), so no null is unexplained.

`readImageDims` and the raster parsers stay untouched.

How the cause is read back: after you publish, I read the published logs filtered on `readPdfDims`. A PDF that still fails will show its real error there.

This same endpoint feeds `/upload`, so PDF gang sheets there are failing on the published site in the same way today; the fix covers both.

## Defect 2 — pluralisation

Add `countLabel(n, singular, plural?)` to `src/lib/utils.ts` and use it in:

- `src/components/builder/ResultPanel.tsx`: "1 design · 35 pieces", also correct for "1 piece".
- `src/routes/cart.tsx` line 125: same two words. The "sheet/sheets" part on line 126 is already correct.
- `ResultPanel.tsx` advisor line: "1 more of … fits" versus "18 more of … fit".
- Admin manifest (`src/routes/admin_.orders.$id.tsx`): check the row and piece counts and fix any that fail for 1.

Also found: the `/upload` cart label reads "1 × 4″×4″ prints". I will fix it to "print" for a quantity of 1 unless you want `/upload` left alone.

## Defect 3 — "Section N of M"

`src/components/builder/SheetPreview.tsx`, label and two buttons only:

- "Section 1 of 4" becomes "Showing 0–10 ft of 35 ft of film".
- "Previous section" / "Next section" become "Previous 10 ft" / "Next 10 ft" (accessible names match).

Why: the windows are positions along one continuous strip, so the label states a position in feet. It has no "N of M" count at all, so there is no number that can be read as a sheet count, and it does not call the windows sheets. The total shown is the paid length, which matches the breakdown above it (30 + 5 = 35).

## Defect 4 — DPI badge

One shared rule, in `src/lib/builder-core.ts` beside `dpiTone`:

`effectiveDpi(width_px, height_px, width_in, height_in)` returns the lower of `width_px / width_in` and `height_px / height_in`, rounded to a whole number, so the level always matches the number shown. If the pixel height is unknown it falls back to the horizontal value.

Callers, both through the same helper and the same `DpiBadge`:

- `src/components/builder/SizeRows.tsx` line 32.
- `src/routes/upload.tsx` line 208 (single-design flow, which has the same width-only defect when its height lock is off).

`DpiBadge.tsx` keeps its `dpi` prop and thresholds. The gang-sheet flow on `/upload` has no free height and is unchanged. "Prints well up to X inches wide" stays as width guidance.

Expected: 900 × 600 px at 3 × 400 in shows "likely to print poorly / 2 DPI"; at 3 × 2 in it still shows "Print-ready / 300 DPI".

## Files

- `src/lib/image-dims.server.ts`
- `src/lib/builder-core.ts`, `src/lib/builder-core.test.ts`
- `src/lib/utils.ts`
- `src/components/builder/ResultPanel.tsx`, `SheetPreview.tsx`, `SizeRows.tsx`
- `src/routes/cart.tsx`, `src/routes/upload.tsx`, `src/routes/admin_.orders.$id.tsx` (only if a count string is wrong)

Not touched: `pricing-core.ts`, package.json, bun.lock, vite.config.ts, `drizzle/migrations/`, checkout, the database.

## Verification, and what cannot be verified here

1. Tests: new cases for `effectiveDpi` (900 × 600 at 3 × 400 → poor; at 3 × 2 → 300 good; unknown height → horizontal) and `countLabel`; existing 14 still pass.
2. Pricing unchanged: recompute 35 @ 4 × 4 and the 501-piece case through the builder quote and confirm $19.99 and $170.98 (1 × 30 ft + 1 × 5 ft). A different number stops the turn.
3. PDF: rebuild a /tmp copy of the final code for production, run it under workerd, upload sample PDFs, and report the logged output. Then upload a PDF through the preview.
4. Browser, 390 and 1366: the three label fixes on `/builder` and the cart; the badge on `/builder` and `/upload` in the stretched case and at all three levels.
5. Last step: `git diff --exit-code -- package.json bun.lock`.

Cannot be verified by me:

- The PDF fix on the published site. It needs a publish, which I will not do. After you publish and upload a PDF, I can read the logs and the stored row.
- Your own `testsheet.pdf`. If it is password-protected or damaged it will still be refused, now with the reason logged.

Test data: checks 3 and 4 add upload rows through the preview. I will list their ids for the launch sweep; the workerd run has no database access and creates none.

## Risks

- The `cjs` path is a deep import. It is stable for pdf-lib 1.17.1, but a future upgrade must re-run check 3. The code comment will say so.
- There is no automated guard for this class of fault: it appears only in a production build run under workerd, and the project has no tool for that installed. Adding one would be a dependency change, so it is not proposed.

## Optional ideas

- For a PDF that genuinely cannot be read, replace the builder's "Please re-upload it" with advice that can work: export as a standard, unprotected PDF, or upload PNG or JPG.
