# Hero illustration: horizontal film, one design per band, three cycling layouts

## What you will see

The slot keeps its exact size and its dawn panel. Inside it:

```text
            ┌────────────────────────────────────────────┬──────┐
   22     ┬ │ ●  ●   ▬▬▬▬▬▬   ▮   ■■■■                     │//////│
 inches   │ │ ●  ●            ▮                            │//////│
          │ │ ●  ●   ▬▬▬▬▬▬   ▮   ■■■■                     │//////│
          ┴ │ ●  ●            ▮   ■■■■                     │//////│
            └────────────────────────────────────────────┴──┬───┘
                             Room for 4 more at no extra cost ┘
                       Several designs. One sheet.
```

- **The film** lies on its side: a paper-coloured sheet drawn at the true proportions of a 3 ft sheet (36 long by 22 wide), length running left to right.
- **The 22-inch label** sits in the left margin, written horizontally on two short lines ("22" / "inches") beside a vertical dimension rule with end ticks spanning the sheet's short edge. No rotated text.
- **Four bands**, left to right. Each band is copies of one shape only, stacked across the 22-inch direction (top to bottom on screen), in one or more columns. The next design starts where the previous band ends. No two shapes ever share a band.
- **The tail** is the last strip of film on the right: warm gold tint with gold diagonal hatching, separated from the artwork by a dashed ink line. Same treatment as now, just turned.
- **The label** "Room for N more at no extra cost" sits just under the sheet, right-aligned to the sheet's end, with a short ink leader line rising from it into the bottom edge of the hatched strip. Label and leader belong to the layout, so they change together with it.
- **Caption** below, unchanged: "Several designs. One sheet."

Shapes are plain geometry in brand tokens (ember, gold, sun, ink on paper): circles, rounded bars, pills, rounded squares, diamonds. Each shape sits in a true-size cell and is drawn slightly inset from it so neighbours do not visually merge at phone size; that inset is the only liberty taken with the geometry.

## The three layouts and their N

Sizes are in inches as "across the film × along the film". I ran all three through the builder's own `composeBuiltSheet` today; these are its outputs, not my arithmetic. All three come out as one 3 ft sheet.

| Layout | Band 1 | Band 2 | Band 3 | Band 4 | Film used | Left over | N |
|---|---|---|---|---|---|---|---|
| A | 8 ember circles 5×5 (4 across, 2 columns) | 2 gold bars 10×6 | 7 ink bars 3×7 | 3 sun squares 6.5×6.5 | 30.625 | 5.375 | **4** |
| B | 15 ink pills 4×2.5 (5 across, 3 columns) | 3 sun circles 7×7 | 4 ember bars 10×3.9 (2 across, 2 columns) | 5 gold diamonds 4.25×4.25 | 27.925 | 8.075 | **15** |
| C | 4 gold panels 10×5.2 (2 across, 2 columns) | 2 ember circles 10×10 | 6 sun bars 6.5×4 (3 across, 2 columns) | 7 ink squares 3×3 | 32.65 | 3.35 | **7** |

How each N is derived (the advisor's rule: take the highest-quantity design, count whole extra columns of it in the leftover, multiply by how many fit across):

- **A** — most repeated is the circle (8). A column of circles needs 5.125 in; 5.375 left holds 1 column (0.25 spare). 1 × 4 across = **4**.
- **B** — most repeated is the pill (15). A column needs 2.625 in; 8.075 left holds 3 columns (0.2 spare). 3 × 5 across = **15**.
- **C** — most repeated is the small square (7). A column needs 3.125 in; 3.35 left holds 1 column (0.225 spare). 1 × 7 across = **7**.

I tuned the sizes so each leftover is a whole number of columns plus under a quarter inch, so the strip visibly matches its count. No layout has a tie for most-repeated, and every band has at least two copies.

N is not typed into the label. The component passes each layout through `composeBuiltSheet` and prints what it returns, and a test pins 4, 15 and 7 and "one 3 ft sheet" so a change to a layout that breaks the claim fails loudly.

## Motion

- One 18-second loop, 6 seconds per layout: 0.6 s cross-fade in, about 4.8 s completely still, 0.6 s cross-fade out as the next fades in. The sheet, dimension rule and caption never move; only the film's contents, tail and label change.
- A whole layout fades as one piece. No stagger, no sliding, no per-band or per-shape entrance — nothing that looks like nesting being worked out.
- Opacity only. Pure CSS keyframes; no JavaScript, no timers, no React state.
- **One thing I am choosing that you did not specify:** on page load layout A is already complete and visible, rather than fading up from an empty sheet. An empty film beside the main button for the first half-second reads as loading, and it keeps the first paint finished. Say so if you want the first fade-in instead.
- **Reduced motion:** the animation is only attached when the visitor has not asked for reduced motion. Otherwise layout A is shown complete and the other two are fully hidden — the same state the page is in before any animation exists, so it cannot be a mid-fade frame.
- Honest note on the cross-fade: for 0.6 s two layouts overlap at partial opacity, so shapes will ghost through each other. I will look at that frame specifically and report it; if it looks muddy the fallback is fade-out-then-fade-in through the bare sheet.

## Accessibility

- Still a single image: `role="img"` with a name and description. Everything inside, including the changing label, is part of that one image and is not exposed separately. No live region, so nothing is announced when it cycles.
- The description describes the idea, not a layout, and contains no N: film 22 inches wide lying lengthways; each design repeated in its own band; a warm shaded strip of paid-for film at the end, labelled with how many more of the most-repeated design would fit at no extra cost; the examples change to show different mixes. It ends with the existing sentence unchanged: "The layout is illustrative and not to scale; spare capacity depends on your order."
- Numbers that will exist anywhere in the illustration, caption and description: 22, and the three derived counts 4, 15 and 7 in the visible label only.

## Technical details

- `src/components/brand/GangSheetIllustration.tsx` — rewritten. Layouts held as data (shape, token, quantity, size); positions computed from `composeBuiltSheet`'s `start_in`, `per_row`, `rows`, so drawing and count come from the same source. `pricing-core.ts` is only imported through `builder-core.ts`, not modified or re-implemented. Outdated "static on purpose" comment replaced.
- `src/styles.css` — one keyframe and one class for the cycle, attached inside `@media (prefers-reduced-motion: no-preference)`, in the file's existing `bt-` style. Three layers share the keyframe with staggered delays.
- `src/lib/builder-core.test.ts` (or a sibling test) — pins the three layouts' N and breakdown.
- `src/routes/index.tsx` — not changed; the slot and its classes stay as they are.
- Not touched: `pricing-core.ts`, `vite.config.ts`, `drizzle/migrations/`, builder, `/upload`, cart, checkout, database, `package.json`, `bun.lock`. Not published.

## Verification

1. Build result for the change, and `bun test`.
2. Previous version served from a temporary copy; hero text column, heading, both buttons, single-design link, PriceTicker and slot compared at 1280 and 390 with a 0.5 px tolerance. No horizontal overflow.
3. At both widths, with the animation clock set to fixed points: each of the three held layouts, and the middle of a cross-fade. Screenshots viewed, not just measured.
4. Per layout: every shape inside the sheet, bands not overlapping, tail and leader touching, label not clipped, all text at least 12 px rendered.
5. Reduced motion emulated: no running animations, exactly one layout visible at full opacity, screenshot viewed.
6. Only opacity is animated; accessibility tree shows one image with the name and description and no live region; numbers present are only 22, 4, 15, 7.
7. `git diff --exit-code -- package.json bun.lock` last.

Cannot be checked from here: Safari and real phones, a real screen reader, and the published site (nothing is published).
