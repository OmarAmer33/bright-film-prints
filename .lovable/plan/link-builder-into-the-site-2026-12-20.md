# Link /builder into the site

Navigation and copy only. Nothing is published.

## What the code says today (checked, not taken from the August document)

Your description of the three paths matches the current code.

| Place | Label today | Goes to today |
|---|---|---|
| Homepage hero, primary button | "Upload your gang sheet →" | `/upload` with `mode: "wholesaler"` |
| Homepage hero, outline button | "Upload your artwork" | `/upload`, no search params |
| Homepage closing section | "Start your order →" | `/upload`, no search params |
| Header, every page | "Start order" | `/upload`, no search params |
| Homepage "How it works" step 01 | plain card, not a link | nowhere |

`/upload` accepts one search param, `mode`, and only the value `wholesaler`; anything else opens single design. The old address `/build` redirects to `/upload` in wholesaler mode and is left alone.

## Homepage (`src/routes/index.tsx`)

1. Hero
   - Primary (gradient) button: "Build a gang sheet →" to `/builder`.
   - Secondary (outline) button: "I have a gang sheet file" to `/upload` with `mode: "wholesaler"`.
   - Below the buttons, a quiet underlined text line: "Just one design? Upload it and we'll size the sheet →" to `/upload` with no mode.
   - Headline, intro paragraph and price ticker unchanged.
2. "How it works" step 01: title "Build or upload", body "Add your designs with sizes and quantities and we lay them out on one sheet — or upload a print-ready gang sheet." The title links to `/builder`, with an arrow so it reads as a link. Steps 02 and 03 unchanged.
3. Closing section: button goes to `/builder`; sentence becomes "Upload your designs, pick sizes and quantities, and we'll get it printed and on its way."

## Header (`src/components/brand/SiteHeader.tsx`)

"Start order" points at `/builder`. Label and styling unchanged.

## Other entry points

| Place | Change |
|---|---|
| Pricing page, button under the length slider | "Start your sheet →" goes to `/builder` |
| Pricing page, closing section | Button goes to `/builder`; text becomes "Not sure what size you need? Upload your designs and we size the sheet for you." |
| How it works page | Button goes to `/builder`. Step 01 becomes "Upload your designs — Drop in print-ready PNGs. For the cleanest press, use transparent backgrounds and high-resolution artwork." Step 02 becomes "We lay them out automatically — Choose a size and quantity for each design. We lay them out together across a 22-inch-wide sheet and price it by the linear foot, from a 3-foot minimum." Steps 03–04 and the intro unchanged |
| Account page, empty order history | "Start your first order" goes to `/builder` |
| Cart, empty state only | "Build a gang sheet →" to `/builder`. Nothing else in the cart file changes: line and price rendering, checkout and the rest stay as they are |
| `/build` redirect | Left alone |

## Cross-links (one line each)

- `/builder`, on the sizes step, directly above the size rows: "Wide artwork, or just one design? Upload it on its own →" to `/upload` with no mode. Added in the page file as one line shown only on step 2; the size rows component and all builder logic are untouched.
- `/upload`, directly under the intro paragraph at the top: "Several designs on one sheet? Use the builder →" to `/builder`. No change to either upload mode.

Each is one new line plus the link import. If either turns out to need more than that, I stop and report instead of restructuring the page.

## Not in this change

- Rotate is not ported into the builder; the single-design flow is not removed; builder logic is not touched. The rotate gap is logged as an open product decision.
- Not touched: `src/components/builder/*`, `src/routes/build.tsx`, checkout, `src/lib/pricing-core.ts`, `package.json`, `bun.lock`, `vite.config.ts`, `drizzle/migrations/`, the database.

## Feature comparison (answer on record, unchanged)

| | Single design on `/upload` | Builder |
|---|---|---|
| Rotate 90° | Yes, offered when the size is wider than the film; quality badge accepts the turned size | No. Width capped at 21.875 in; the turned size is flagged as stretched |
| Size presets | Left chest, Youth front, Adult front, Full back, Custom (placeholder widths) | None |
| Price while typing | Live total, per-piece price, per row / rows / length | Only after "Calculate my sheet"; no per-piece price |
| Upscale | Not a feature; the "sharpen" link opens a "coming soon" page | Same badge without the link |
| Background removal | Does not exist | Does not exist |

The builder alone has: several designs, several sizes per design, one shared sheet, the "room for N more" advice, the layout preview, the stretched-proportions warning, better PDF handling and a stricter checkout check.

## Technical details

- Files changed: `src/routes/index.tsx`, `src/components/brand/SiteHeader.tsx`, `src/routes/pricing.tsx`, `src/routes/how-it-works.tsx`, `src/routes/account.tsx`, `src/routes/cart.tsx` (empty state only), `src/routes/builder.tsx` (one line), `src/routes/upload.tsx` (one line). Link targets and strings only.
- Hero text link and cross-links are plain router `Link`s; `GradientButton` is not modified.
- Project memory: replace "No nav or home links in Phase A" with "the builder is the primary start of an order; both upload paths stay reachable"; record the rotate gap as an open decision in the roadmap.

## Checks before reporting

- Build result for the change.
- In the running preview, at desktop and phone width: click every changed link and confirm where it lands — hero primary, hero secondary (lands with "My gang sheet" selected), hero text link (lands with "My artwork" selected), header, homepage step 01, homepage closing section, pricing (both), how it works, account empty state, empty cart, and both cross-links. Hero screenshots at both widths.
- The report lists which links were actually clicked and which were only read in the code. The account empty state needs a signed-in account with no orders; if I cannot reach it without creating an account, I will say it was not clicked.
- Existing tests still pass (no logic changed, none added).
- `git diff --stat` shows only the eight files above; `git diff --exit-code -- package.json bun.lock` as the last step.
- Checked in preview only; the published site does not change until you publish.
