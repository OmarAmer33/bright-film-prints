# Move the hero's top-right sunburst behind the headline on desktop

## One decision needed before I build

You asked for `md:` overrides, and also for the burst to be identical at 768. Those two cannot both hold: `md:` starts at exactly 768px, so an `md:` override would move the burst at 768.

This plan uses `lg:` (1024px and up) instead, which keeps 390 and 768 identical and moves the burst at 1280, 1440 and 1536. From 768 to 1023 the burst stays top-right as it is today. If you would rather it move from 768 up, say so and the "identical at 768" check is dropped.

## The change

One line in `src/routes/index.tsx`. The base classes are not edited; three classes are appended.

Before:

```text
-top-40 right-[-10%] h-[560px] w-[560px] opacity-[0.16] blur-[1px]
```

After:

```text
-top-40 right-[-10%] h-[560px] w-[560px] opacity-[0.16] blur-[1px] lg:top-[-70px] lg:right-auto lg:left-[calc(50%-625px)]
```

Opacity stays at 0.16 unless the contrast check after the build says otherwise (see below).

## How the position was derived

Measured in a test browser, nothing guessed:

- At 390 the burst's centre is at (149, 185) and the headline's text spans x 16–362, y 159–254. So on mobile the centre sits 38% of the way across the headline and 27% of the way down it.
- At 1280, 1440 and 1536 the headline's text is the same size every time: 539px wide, 273px tall, starting 24px inside the content container and 136px below the top of the hero.
- Applying the mobile relationship: 38% across is 207px into the headline, 27% down is 74px into it. That puts the burst's centre 345px left of the page's centre line and 210px below the hero's top, which is `left: calc(50% - 625px)` and `top: -70px` for a 560px burst.

## Positioning approach: fixed offset from the centre line

- A percentage of the hero does not work: the hero is full-bleed but the content is in a centred 1152px container, so the headline's distance from the left edge changes with width (88px at 1280, 168px at 1440, 216px at 1536).
- A fixed offset from the hero's centre line follows the container exactly once the container reaches its maximum width, which covers 1280, 1440 and 1536 (and 1920).
- Moving the burst inside the container would be equally stable, but an absolutely positioned element inside the container paints on top of the text column, not behind it. Keeping it where it is preserves today's paint order with no extra stacking rules, so the burst stays outside the container.

Simulated centre positions against the headline text box (centre must fall inside it):

| Width | Burst centre | Headline text box (x, y) | Inside |
|---|---|---|---|
| 1024 | (167, 275) | 24–463, 204–426 | yes |
| 1280 | (295, 275) | 88–627, 201–474 | yes |
| 1440 | (375, 275) | 168–707, 201–474 | yes |
| 1536 | (423, 275) | 216–755, 201–474 | yes |

1024 is computed from its measured headline box; the other three were simulated and measured.

## Contrast measured ahead of the build (simulated position, opacity 0.16)

Strongest tint found under each line of text, at 1280, 1440 and 1536:

| Text | Size and weight | Needs | Today | After |
|---|---|---|---|---|
| Headline, ink words | 88px, 800 | 3:1 (large) | 18.22:1 | 14.02:1 |
| Body paragraph, ink at 70% | 20px, 400 | 4.5:1 | 6.80:1 | 6.49:1 |
| "Just one design?" line, ink at 70% | 14px, 400 | 4.5:1 | 6.33–6.80:1 | unchanged |
| Its link, ink | 14px, 500 | 4.5:1 | 18.10–18.22:1 | unchanged |

The small line is not at risk: the moved burst ends above it. The slight tint it already carries at 1280 comes from the second, bottom-left sunburst, which is not being changed. On that evidence no opacity reduction is expected.

Not yet measured: the gradient words "brighter price." They are orange-to-red on white today and will sit on the tint afterwards. I will measure them after the build and report the number. The headline itself is out of scope, so if they fall short I will report it and stop rather than change anything.

## Checks after the build, in this order

Each check stops the run if it fails.

1. Position: burst box at 390 and 768 identical to before within 0.5px; centre inside the headline box at 1280, 1440 and 1536.
2. Paint order: the burst is behind all hero text and both buttons at every width, and still ignores clicks. Verified by checking which element sits on top at points on the headline, paragraph, both buttons and the link, and by clicking both buttons and the link.
3. Contrast: re-measured on the real build for the headline, paragraph, small line and its link, plus the gradient words, with size, weight and threshold for each. If the paragraph or small line fails, lower the burst's opacity at `lg:` only until it passes and report the value.
4. No layout shift: headline, paragraph, both buttons, quiet link, PriceTicker and media slot have identical boxes before and after at 390, 768, 1280 and 1536.
5. Illustration untouched: the 36-second regression check at 1280 and 390 (never more than one layout or one "Room for N more" label), and the caption/sheet edge alignment check.
6. `bun test` passes and the build is clean.
7. Last: `git diff --exit-code -- package.json bun.lock`.

## Scope confirmation in the report

The report will list, from the diff, that the only changed line is the first hero sunburst, and that each of these shows no changed lines: the second hero sunburst, the ClosingCTA and SiteFooter sunbursts, the sunbursts on about, contact, faq, how-it-works and pricing, `Sunburst.tsx`, the `bt-sunburst` utility, `GangSheetIllustration.tsx`, `gang-sheet-layouts.ts`, all of `src/styles.css` (including every sheet-reveal rule and both caption keyframe sets), the rest of the hero, `pricing-core.ts`, `package.json` and `bun.lock`.

Anything I cannot measure will be named as not measured.

## Technical details

- The three appended classes are standard Tailwind arbitrary values; no stylesheet change is needed.
- `lg:right-auto` releases the base `right-[-10%]` so `left` takes effect; this will be confirmed by the measured box, not assumed.
- The burst's "float" class has no animation rule that my search of the stylesheet found, so the burst appears to be static; the check will confirm it has no running animation before sampling colours.
- Nothing will be published.
