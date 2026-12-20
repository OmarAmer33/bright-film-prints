# Close the gap beside the hero headline (desktop)

Replaces the sunburst-only plan; the sunburst move is change 4 here. Every "after" number below was measured in a test browser with the changes simulated, not estimated. Nothing has been built.

## Two things you should decide

**A. Where the changes start: 1024px, not 768px (my recommendation).**
You asked for 390 and 768 to stay unchanged. If changes 1 and 2 start at 768 (`md:`), 768 changes a lot, and the price strip wraps onto two lines there because the right column is only 319px wide. Starting all four changes at 1024 (`lg:`) keeps 390 and 768 exactly as they are today and matches the sunburst. The cost: from 768 to 1023 the gap beside the headline stays as it is now (193px above and below the panel at 768).

**B. 5:4 is slightly taller than the drawing can use.**
At 5:4 the panel is 401.3px tall and the drawing does grow, but it then runs out of width, leaving about 45px of spare height inside the card (about 22px above and below the drawing). A panel of 7:5 (358px tall) is the tallest the drawing fills completely. The trade:

| Panel | Sheet size | Spare height inside card | Gap above / below right column |
|---|---|---|---|
| Today, 16:10 | 344.2 × 210.3 | none | 138.6 / 138.7 |
| 5:4 (as asked) | 401.9 × 245.6 | about 45px | 24.8 / 24.8 |
| 7:5 | 401.9 × 245.6 | none | about 46 / 46 (calculated, not simulated) |

The plan builds 5:4 as you asked unless you say 7:5.

## The four changes

**1. Panel shape from 1024px: 16:10 becomes 5:4.**
At 1280, 1440 and 1536: panel 313.5px to 401.3px tall (width 501.6 unchanged). The drawing's box grows from 256.2px to 344.0px tall and the sheet itself from 344.2 × 210.3 to 401.9 × 245.6, about 17% larger. So it does scale up, with the caveat in B.

**2. Price strip moves under the illustration from 1024px; one copy only.**
The strip becomes its own item in the hero layout, placed by CSS: after the quiet link on small screens (as today), under the panel in the right column from 1024px. Its markup and props are not edited, and there is exactly one in the page. Below 1024 its position is unchanged.
From 1024px it sits left-aligned under the panel with its existing 32px space above.
One side effect to know: a screen reader still meets the strip before the illustration at every width, which is the mobile order.

**3. `items-center` stays.**
Measured residual at 1280, 1440 and 1536 after changes 1 and 2: 49.5px, split 24.8px above the panel and 24.8px below the price strip. Text column 590.8px to 520.8px; right column 471.3px. That is under your 100px limit, so no top-aligning is proposed. At 1024: 51.7px, split 25.8 / 25.8.
The hero section becomes 70px shorter at these widths (814.8px to 744.8px).

**4. Sunburst behind the headline from 1024px.**
Changes 1 to 3 do not move the headline: its text box measured identical before and after (539.0 × 273.2, same position) at 1280, 1440 and 1536. So the derived offsets still hold:

```text
before: -top-40 right-[-10%] h-[560px] w-[560px] opacity-[0.16] blur-[1px]
after:  -top-40 right-[-10%] h-[560px] w-[560px] opacity-[0.16] blur-[1px] lg:top-[-70px] lg:right-auto lg:left-[calc(50%-625px)]
```

The headline box will be re-measured on the real build and the offsets re-derived if it differs.

## Expected className changes in `src/routes/index.tsx` (hero only)

```text
Hero grid
before: relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-16 sm:px-6 sm:pt-24 md:grid-cols-[1.05fr_0.95fr] md:gap-12 md:pb-28 md:pt-28
after:  same, with the row gap replaced by explicit margins on the items and, from lg:, rows that keep the panel and price strip together as one centred stack

Media slot
before: ... order-last ... md:order-none md:max-h-none md:aspect-[16/10]
after:  ... md:max-h-none md:aspect-[16/10] lg:aspect-[5/4], plus its placement classes
```

The exact final strings will be in the report; they depend on the measurements coming out identical at 390 and 768, and I will not hand you strings I have not verified. The price strip's wrapper `<div className="mt-8">` moves out of the text column to become the layout item; `PriceTicker` itself is untouched.

## Caption wipe: expected to need retiming

Change 1 enlarges the sheet at 1024px and up, so the caption/sheet alignment check should fail there. Predicted new values for the wide caption timing only: about 878ms duration (from 1025ms), starting about 34ms after the sheet's sweep begins (from 37ms before). These are predictions; the real numbers will come from measurement. Only the caption's own wide keyframes and delay change. The sheet's masks, delays, print rules, keyframes and layer cycling are not touched, and the small-screen caption timing should not need to change because 390 is unchanged.

## Checks, in order; a failure stops the run

1. Geometry before and after at 390, 768, 1280, 1440, 1536: text column height, panel box, drawing box, sheet size, gap above and below. 390 and 768 unchanged within 0.5px.
2. Mobile order at 390: headline, body, buttons, quiet link, price strip, illustration. Exactly one price strip in the page.
3. Sunburst: box identical at 390 and 768; centre inside the headline's text box at 1280, 1440, 1536; behind all hero text and both buttons; ignores clicks; both buttons and the quiet link clicked successfully.
4. Contrast, measured on the build with size, weight and threshold for each: headline ink words, gradient words, body paragraph, the "Just one design?" line and its link, and the price strip in its new place. If a line fails because of the sunburst, lower the sunburst's opacity at `lg:` only and report the value.
5. Illustration: the 36-second regression check at 1280 and 390, then caption/sheet edge alignment. If alignment fails, retime the caption's own animation only, report the numbers, and re-run both.
6. `bun test`, clean build, then `git diff --exit-code -- package.json bun.lock` last.

Already measured for the sunburst at its new position (simulated): headline ink words 14.02:1 (needs 3:1), body paragraph 6.49:1 (needs 4.5:1), small line 6.33 to 6.80:1 and its link 18.10 to 18.22:1 (need 4.5:1), all unchanged for the small line because the burst ends above it.

Not yet measured: the gradient words "brighter price." over the tint, and the price strip's grey "$3.63 / sq ft" text. If either falls short for a reason that is not the sunburst (the gradient words may already be below 3:1 at their lightest end on plain white), I will report it and not change the headline or the strip.

## Must not change — confirmed from the diff in the report

- `GangSheetIllustration.tsx`, `gang-sheet-layouts.ts`, and every sheet-reveal rule in `src/styles.css`. The only stylesheet lines that may change are the caption's own wide timing, and only if check 5 requires it.
- The second hero sunburst, the ClosingCTA and SiteFooter sunbursts, the sunbursts on about, contact, faq, how-it-works and pricing, `Sunburst.tsx`, the `bt-sunburst` utility.
- The trust band and its four items.
- The headline's text, size and clamp; body copy; both buttons; quiet link; `PriceTicker`'s markup and props.
- `src/lib/pricing-core.ts`, `package.json`, `bun.lock`.

## Technical details

- Layout: the text block, the price strip wrapper and the panel become three direct items of the hero grid, in that DOM order (which is the mobile reading order, so `order-last md:order-none` on the panel is no longer needed). From 768 to 1023 the strip sits in column 1 under the text and the panel spans both rows in column 2, reproducing today's layout. From 1024 the text spans all rows in column 1 and the panel and strip occupy the two middle rows of `lg:grid-rows-[1fr_auto_auto_1fr]` in column 2, so `items-center` centres them as one stack.
- Row gap becomes zero with explicit margins (`mt-8` on the strip, `mt-10` on the panel below 768) so spacing matches today to the pixel; column gap stays `md:gap-x-12`.
- The panel's drawing is width-limited at 5:4 (475.6px box, 213-unit window, scale 2.233); that is the cause of the spare height in decision B.
- Nothing will be published.
