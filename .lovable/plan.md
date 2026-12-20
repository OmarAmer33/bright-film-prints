# Link /builder into the site

Navigation and copy only. Nothing is published.

## What the code says today (checked, not taken from the August document)

Your description of the three paths matches the current code. No difference that needs a decision before building.

| Place | Label today | Goes to today |
|---|---|---|
| Homepage hero, primary button | "Upload your gang sheet →" | `/upload` with `mode: "wholesaler"` |
| Homepage hero, outline button | "Upload your artwork" | `/upload`, no search params |
| Homepage closing section | "Start your order →" | `/upload`, no search params |
| Header, every page | "Start order" | `/upload`, no search params |
| Homepage "How it works" step 01 | plain card, not a link | nowhere |

Three things you did not mention, for completeness:
- `/upload` accepts exactly one search param: `mode`, and only the value `wholesaler`. Anything else is dropped and the page opens on single design. Its on-page toggle reads "My artwork" / "My gang sheet".
- An old address `/build` still exists and redirects to `/upload` in wholesaler mode. Nothing links to it. It stays as is; note how close the name is to `/builder`.
- `/builder` and `/upload` do not link to each other, and the footer has no order link at all.

## Homepage changes (`src/routes/index.tsx`)

1. Hero
   - Primary (gradient) button: "Build a gang sheet →" to `/builder`.
   - Secondary (outline) button: "Upload a print-ready gang sheet" to `/upload` with `mode: "wholesaler"`.
   - Below the buttons, a quiet underlined text line: "Just one design? Upload it and we'll size the sheet →" to `/upload` with no mode.
   - Headline, intro paragraph and price ticker unchanged.
2. Closing section: the button goes to `/builder`. Its sentence "Upload a PNG, pick a size…" describes the single-design flow, so it becomes "Upload your designs, pick sizes and quantities, and we'll get it printed and on its way."
3. "How it works" step 01: the card's title becomes a link to `/builder` (with an arrow so it reads as a link); steps 02 and 03 stay plain.

## Header (`src/components/brand/SiteHeader.tsx`)

"Start order" points at `/builder`. Label and styling unchanged. It is already visible on phones, so the mobile menu needs nothing.

## Where I disagree or would adjust

- Step 01 copy. "Arrange your art on a gang sheet in the browser" promises something the builder does not do: there is no canvas and nothing to arrange; the customer picks sizes and quantities and we lay out the rows. Linking that sentence to the builder as written sets up a let-down. Proposed: title "Build or upload", body "Add your designs with sizes and quantities and we lay them out on one sheet — or upload a print-ready gang sheet." Say if you would rather keep the current wording and only add the link.
- Secondary button wording. "Upload a print-ready gang sheet" is long next to the primary on a phone; the two buttons will stack there, which is fine and keeps the hierarchy. A shorter alternative is "I have a gang sheet file".
- Everything else in your recommendation I agree with, including two buttons plus a text link rather than three buttons.

## Other places that send a new customer to `/upload` (item 5)

| Place | Today | Recommendation |
|---|---|---|
| Pricing page, button under the length slider ("Start your sheet →") | `/upload` | Change to `/builder` |
| Pricing page, closing section ("Start your sheet"), text "Upload your art and our calculator sizes the sheet for you." | `/upload` | Change to `/builder`; text becomes "Upload your designs and we size the sheet for you." |
| How it works page, button "Start your sheet →" | `/upload` | Change to `/builder`, and reword steps 01–02 from one design to several ("Upload your designs", "We lay them out across a 22-inch sheet…"). Without the rewording the page describes one flow and the button opens another |
| Account page, empty order history ("Start your first order") | `/upload` | Change to `/builder` |
| Cart, empty state ("Upload art →") | `/upload` | I would change it to "Build a gang sheet →" / `/builder`, because an empty cart is the start of an order, not mid-order. But you excluded the cart, so it stays untouched unless you say otherwise |
| `/build` redirect | `/upload` wholesaler | Leave. Old address, unlinked |
| FAQ "What file should I upload?" | no link | Leave |

Default if you approve as is: the pricing, how-it-works and account rows are changed; the cart is not.

Optional, not included: a one-line "Several designs? Use the builder" link on `/upload`, and the reverse on `/builder`. Both sit in files you asked to keep unchanged.

## Does single-design `/upload` do anything the builder cannot?

Yes, three real things and one apparent one.

| | Single design on `/upload` | Builder |
|---|---|---|
| Rotate 90° | Yes. When the size is wider than the film it offers "Rotate 90°?" and the quality badge treats the turned size as correct | No. Width is capped at the film width, and entering the turned size is flagged as stretched and scored as low quality. A wide banner (say 30 × 10 in) can only be ordered through `/upload` |
| Size presets | Left chest, Youth front, Adult front, Full back, Custom (widths still marked as placeholders) | None; starts at the largest size that prints at 300 DPI |
| Price while typing | Live total, per-piece price, per row / rows / length update as you type | Price appears only after "Calculate my sheet"; no per-piece price |
| Upscale | Not a feature. A low-quality badge shows a "sharpen" link, but it opens a "coming soon" page | Same badge without the link |
| Background removal | Does not exist | Does not exist |

What the builder has that `/upload` lacks: several designs, several sizes per design, one shared sheet (one 3 ft minimum instead of one per design), the "you have room for N more" advice, the layout preview, the stretched-proportions warning, and better PDF handling (it starts from the PDF's real size; single design has no ratio lock or quality badge for PDFs). The builder's checkout check is also stricter.

Conclusion for your decision: for one upright design the builder is equal or better, so the flow is mostly redundant, but not entirely. Retiring it would lose rotate for wide art, the garment presets and the live price. Rotate is the one that blocks real orders; it would need to go into the builder first, which is outside this change. Nothing is removed here.

## Technical details

- Files changed: `src/routes/index.tsx`, `src/components/brand/SiteHeader.tsx`, `src/routes/pricing.tsx`, `src/routes/how-it-works.tsx`, `src/routes/account.tsx`. Link targets and strings only.
- Hero text link is a plain router `Link`; `GradientButton` is not modified.
- Not touched: `src/routes/builder.tsx`, `src/components/builder/*`, `src/routes/upload.tsx`, `src/routes/cart.tsx`, `src/routes/build.tsx`, checkout, `src/lib/pricing-core.ts`, `package.json`, `bun.lock`, `vite.config.ts`, `drizzle/migrations/`, the database.
- Project memory: replace "No nav or home links in Phase A" with "the builder is the primary start of an order; both upload paths stay reachable".

## Checks before reporting

- Build result for the change.
- In the running preview, at desktop and phone width: click every changed link and confirm where it lands — hero primary to the builder, hero secondary to `/upload` with "My gang sheet" selected, text link to `/upload` with "My artwork" selected, header, closing section, step 01, pricing (both), how it works, account empty state. Screenshot the hero at both widths to confirm the hierarchy.
- `git diff --stat` shows only the five files above; `git diff --exit-code -- package.json bun.lock` as the last step.
- Reported as checked in preview only; the published site will not change until you publish.
