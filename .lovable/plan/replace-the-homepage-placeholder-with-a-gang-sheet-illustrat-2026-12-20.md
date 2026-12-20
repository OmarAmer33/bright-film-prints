# Replace the homepage placeholder with a gang-sheet illustration

Plan only. No app changes, dependency changes, database changes or publishing until approval.

## Confirmed current state

- `HeroPlaceholder` is a local function in `src/routes/index.tsx`. A codebase search found its only rendered use in the homepage hero. It can be removed entirely when replaced, together with its obsolete photography/video swap comments.
- The existing slot is a rounded, bordered dawn panel with a warm shadow: 4:3 on small screens, capped at 280px high, and 16:10 on desktop. Keep its existing placement and sizing classes.
- Tailwind v4 is configured through `src/styles.css` and the existing Vite integration, not a separate Tailwind configuration file. The stylesheet exposes paper, dawn, gold, sun, ember, ink, stone and line through named utilities and CSS variables.
- The pricing page explicitly says every sheet is 22 inches wide; `pricing-core.ts` also defines the physical film width as 22 inches. That is the only numeric product label this illustration will use. Its drawn height is schematic, not a quoted film length.
- The hero is not currently wrapped in `Reveal`. Lower sections use it for one-time fades and small upward movement, including staggered cards. This motion assessment is based on the source, not a new visual inspection of the published page.

## What you will see

A quiet product diagram rather than a photograph or a pretend screenshot of the builder.

1. Keep the existing warm dawn panel. Centre an upright, flat paper-coloured film rectangle within it, with a fine line-coloured edge and a restrained token-based shadow. No perspective tilt or rolled corner: those would make the layout harder to read.
2. Place a thin ink dimension rule immediately above the sheet, with short end ticks and the centred label **22 inches**. It spans the sheet itself, not the surrounding panel. No vertical measurement.
3. Fill roughly the upper three quarters of the sheet with four compact rows of original abstract shapes, maintaining a slim margin around the artwork and visible gaps between shapes:
   - Top row: a large ember circle beside two smaller rounded gold rectangles, stacked.
   - Second row: a broad sun rounded rectangle beside a smaller ink circle.
   - Third row: two narrow ember bars beside a wider gold rounded block.
   - Fourth row: a small ink rounded block beside two sun circles.
   These are plain geometries, not badges, symbols, logos or recognisable artwork. Variation in their size and arrangement communicates several designs sharing one sheet without suggesting an interactive canvas or a packing algorithm.
4. Below the last row, draw a horizontal dashed ink divider. Extend a lightly shaded line/dawn tail from that divider to the bottom edge of the film. A faint diagonal hatch makes the unused region distinguishable without relying on colour alone. Put **Unused paid film** in ink inside this tail.
5. Beneath the drawing, inside the same panel, use readable HTML supporting text:
   **Several designs. One sheet.**
   **We show you when more will fit at no extra cost.**
   The second sentence describes the builder's conditional advice, not a promise that every order has spare capacity. No quantity, sheet length, price, utilisation percentage or savings figure is added.

The drawing will be deliberately illustrative, not to scale. Its shaded tail is an example of leftover paid film, not a measurement or result for an actual order. Include that distinction in its accessible description.

## Motion recommendation

**Keep the entire illustration static for the first version, including its rows.**

The relationship between artwork and unused paid film is the message; showing all of it immediately is clearer than progressively assembling it. Row animation could imply live nesting or calculation, while the existing section reveals already provide movement elsewhere. No new `Reveal` wrapper, animation, timer or motion-specific variant is needed. Existing page motion stays unchanged.

## Responsive and accessible treatment

- Fit the complete diagram and supporting text inside the existing slot, retaining its aspect ratios and height limits. Do not crop the film or its tail.
- Use an SVG viewBox with proportional scaling and a centred upright sheet. Keep the caption as HTML so it stays readable rather than shrinking with the drawing.
- At 390px width, aim for a diagram about 180–190px tall with enough room for the two short caption lines and panel insets; adjust internal spacing, not the surrounding hero layout. Keep the dimension and tail labels at a readable rendered size, about 12px or larger.
- Use ink for both labels, not a faint stone label. Use the named brand colours for shapes and shading. No hardcoded colour values, including shadows or hatch strokes.
- Give the SVG `role="img"`, a title and a description connected with unique IDs. Proposed name: **Several designs on a gang sheet**. Proposed description: **Illustration of 22-inch-wide film holding several abstract designs, with a shaded area of unused paid film below them. The layout is illustrative and not to scale; spare capacity depends on your order.**
- Keep the supporting caption available as normal text. Do not make the SVG focusable or expose each abstract shape as an individual image.
- Light mode only; no dark-mode branches or styling changes elsewhere.

## Implementation scope after approval

- Add `src/components/brand/GangSheetIllustration.tsx` containing the original inline SVG and supporting caption. Use existing utilities and `var(--token)` values for SVG fills/strokes and token-based shadow treatment; no new colours or stylesheet changes should be needed.
- In `src/routes/index.tsx`, import and render it in place of `HeroPlaceholder`; remove that now-unused local function and obsolete swap instructions. Keep the media-slot wrapper classes unchanged.
- Leave the hero text column, both buttons, single-design text link, PriceTicker, background sunbursts, other sections and existing Reveal uses exactly as they are.
- No changes to the builder, `/upload`, cart, checkout, database, `src/lib/pricing-core.ts`, `vite.config.ts`, `package.json`, `bun.lock` or anything under `drizzle/migrations/`.

## Verification after approval

1. Read the fresh platform build result after the implementation. If there is no fresh entry or its typecheck times out, run the project's specified typecheck. A failed check stops work and is reported rather than stepped over.
2. Inspect the running homepage in headless Chromium at **1280×1800** and **390×1800**, taking viewport screenshots. Check the whole hero as well as the panel: sheet and dimension rule fully visible, four rows distinct, tail clearly separated, labels and caption readable, no clipping or horizontal overflow.
3. Capture a before-and-after baseline at those sizes to compare the untouched text column, button labels/destinations, single-design link and PriceTicker. The existing wrapper should reserve the same space and avoid layout movement.
4. Check the accessibility tree for the image name and description and normal caption text. Check that the illustration adds no keyboard stop. Check with reduced motion enabled that it remains fully visible and static.
5. Search again to confirm `HeroPlaceholder` and its internal photography note are gone, without deleting unrelated components or content.
6. Review the final diff for the narrow scope and protected paths. Do not add styling snapshots or pricing tests for a purely presentational change. Immediately before reporting, run `git diff --exit-code -- package.json bun.lock` as the last check.
7. Report what was actually observed in the preview and any unverified item. No publishing or claim of a published-site verification.
