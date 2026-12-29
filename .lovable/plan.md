# Upload bucket limits and headline gradient contrast

Two unrelated changes. Nothing else is added. Nothing is published.

## Change 1 — `uploads` bucket limits

### What I measured (57 objects, queried today)

| | Bytes | |
|---|---|---|
| Min | 15 | a test PDF |
| Median | 18,042 | 18 KB |
| 90th percentile | 7,295,649 | 7.3 MB |
| Max | 47,202,515 | 47.2 MB, PNG 6600 × 2383 px, 28 Aug |
| Total | 172,497,083 | 172.5 MB |

By type: 39 PNG (2,339 B to 47.2 MB), 6 JPEG (all 5,460 B), 12 PDF (15 B to 54,348 B). No other type is stored.

**Largest real customer upload: could not be determined.** All 57 upload records are `pending` with no customer and no order item attached, so nothing in the data separates customer files from test files. The four largest (47.2, 31.5, 31.5, 15.7 MB) all come out at exactly 3.0 bytes per pixel, which is what incompressible noise produces, so I read them as synthetic test images. That is an inference, not a fact from the data.

### Theoretical maximum

- 22 in × 360 in (`MAX_TIER_IN`) at 300 DPI = **6,600 × 108,000 px = 712.8 megapixels**. Uncompressed: 2.14 GB as RGB, 2.85 GB with transparency.
- Compression seen in the bucket, applied to that size:
  - flat artwork (18000 × 6600 file, 0.006 bytes/px): about 4 MB
  - detailed artwork (5000 × 5000 file, 0.41 bytes/px): about **296 MB**
  - noise (3.0 bytes/px): about 2.1 GB
- Realistic estimate for a full 30 ft PNG at 300 DPI: **roughly 100 to 300 MB**. Only two files give a realistic density, so this is a rough range.

### Proposed cap: 50 MB (52,428,800 bytes) — and why it does not clear that maximum

The plan cannot honestly offer a cap that "comfortably clears" 300 MB, for a reason found in the code:

- The bucket only accepts writes from the server. Its access rules deny visitors and signed-in users outright; every file arrives through `/api/uploads/upload`.
- That handler already refuses anything over `50 * 1024 * 1024` bytes and holds the whole file in server memory before storing it.

So 50 MB is the real ceiling today. A bucket cap above it would admit nothing extra for customers and would only loosen the backstop. A bucket cap below it would turn files the app accepts into "Upload failed". I therefore propose the bucket cap equal to the handler's, to the byte.

What 50 MB allows at the detailed-artwork density: about 6,600 × 19,400 px, a sheet roughly 5.4 ft long at 300 DPI. Longer full-resolution PNG sheets are already refused today; PDFs are far smaller and unaffected. Accepting 100 to 300 MB files would need a different upload path, which is separate work and not in this plan.

**Decision for you:** approve 50 MB as above, or name a higher number and accept that it changes nothing for customers until the handler changes.

### MIME list — exactly what the pipeline reads

`image/png`, `image/jpeg`, `application/pdf`

- `image-dims.server.ts` reads PNG and JPEG headers and PDF page size, nothing else.
- The handler's allow-list and both file pickers (`/upload` and `/builder`) name the same three.

### How it is applied

One storage configuration call that I run: update bucket `uploads` with file size limit 50 MB and the three types. No SQL (this platform rejects SQL changes to bucket settings) and no app code change. The setting is not recorded in `supabase/migrations/` for that reason.

### Things I will flag, not fix

- Both the handler and the bucket trust the file type the browser declares; neither inspects the bytes.
- The bucket cap is a backstop, not a new protection for visitors: direct uploads were already blocked.

## Change 2 — Headline gradient contrast

### Structure, and the approach it requires

- The headline uses the class `text-gradient-accent`, which paints the shared token `--gradient-text` (`--sun` to `--ember`).
- That class is also used for the rewards amount on the order page, and `--sun` is used across the site.
- So neither token changes. I add one text-only token `--gradient-text-headline` and one utility `text-gradient-headline`, and change only the class on the headline's span in `src/routes/index.tsx`.

### Measured now (weight 800; 44px at 390, 53.76px at 768, 88px from 1280; all need 3:1)

Strongest sunburst tint under the gradient words: `#FDDAD5` at 390, 1280 and 1536. At 768 the sunburst is not behind the headline, so only plain white applies there.

| | Over tint | On white |
|---|---|---|
| Light end of the gradient, as drawn (`#FF6D00`) | 2.17:1 | 2.82:1 |
| Lightest point inside a letter (`#FF6A00`) | 2.20–2.21:1 | 2.86–2.87:1 |
| Worst single pixel, letter against what is behind it | 2.26:1 (390), 2.27:1 (1280, 1536) | 2.87:1 (768) |
| Dark end inside a letter | 3.04:1 | 3.95:1 |

Two findings while measuring:

- **`--sun` does not render as `#FF7A00`.** The token is outside what screens can show and is drawn as `#FF6D00`. `#FF7A00` itself would be 2.01:1 over the tint. I am not touching the token; flagging it only.
- The browser blends this gradient so that the middle is slightly brighter than a straight mix of the two ends. A colour computed on paper (`#CF6100`) came out at 2.996:1 when drawn, so I solved against the drawn result instead.

### Proposed colour: `#CE6100`

Method: held the hue of `#FF7A00`, searched every colour of that hue for the one nearest `#FF7A00` that reaches 3:1, then previewed it in a test browser (no file changed) and stepped darker until the drawn gradient passed at every width.

| With `#CE6100` as the light end | 390 | 768 | 1280 | 1536 |
|---|---|---|---|---|
| Worst single pixel | 3.01:1 | 3.91:1 (white) | 3.02:1 | 3.02:1 |
| Lightest point in a letter, over tint | 3.002:1 | n/a | 3.002:1 | 3.002:1 |
| Lightest point in a letter, on white | 3.90:1 | 3.91:1 | 3.90:1 | 3.90:1 |
| Dark end, over tint | 3.10:1 | n/a | 3.11:1 | 3.11:1 |
| Dark end, on white | 4.03:1 | 4.03:1 | 4.03:1 | 4.03:1 |

The stop itself is 3.03:1 over the tint and 3.94:1 on white. Headline box, font size and line count were identical in the preview.

**Honest caveats:**

- It passes by 0.002. That is the smallest darkening, as asked, but it was measured in one browser; another browser's text smoothing could land a hair under. `#CB6000` would give about 3.10:1 at the stop (computed, not previewed). Say so if you want the margin.
- The orange end becomes about as dark as the red end, so the gradient reads as a shift from burnt orange to red rather than light to dark. It is visibly deeper than the brand orange.
- Not in scope and unchanged: the rewards amount on the order page uses the old gradient at 14px and will still be below 4.5:1.

## Technical details

- `src/styles.css`: add `--gradient-text-headline: linear-gradient(135deg, #CE6100 0%, var(--ember) 100%);` next to `--gradient-text`, and `@utility text-gradient-headline` beside `text-gradient-accent`. No existing line edited.
- `src/routes/index.tsx` line 97: `text-gradient-accent` → `text-gradient-headline`. Nothing else.
- Bucket: `storage_update_bucket(name="uploads", file_size_limit="50MB", allowed_mime_types=["image/png","image/jpeg","application/pdf"])`.

## Checks, in order; a failure stops the run

1. **Bucket read-back:** query the stored values. The size must read exactly 52,428,800; if "50MB" is stored as 50,000,000 I stop and report, since that would reject files the app accepts.
2. **Bucket enforcement:** send a 60 MB PNG and a small GIF straight to storage, bypassing the app (it would refuse both first), and show both rejections. If I cannot reach storage directly with the tools available, I will say enforcement is unproven rather than passed.
3. **Bucket regression:** upload a normal PNG and a normal PDF through `/upload` and through `/builder` in a browser and confirm each shows its dimensions. Test files are removed afterwards, or listed by name if removal is refused.
4. **Contrast:** re-measure on the real page at 390, 768, 1280, 1536: both ends, over the tint and on white, with thresholds.
5. **No visual regression:** headline box, font size and line count identical at all four widths.
6. **Illustration:** the 36-second check at 1280 and 390 (never more than one layout or label) and the caption/sheet alignment check. Those scripts were in temporary storage that has been cleared, so I will rebuild them to the same definitions and say so.
7. `bun test`, clean build, must-not-change list confirmed from the diff, then `git diff --exit-code -- package.json bun.lock` last.

## Must not change (confirmed from the diff in the report)

- `GangSheetIllustration.tsx`, `gang-sheet-layouts.ts`, every sheet-reveal and caption rule in `src/styles.css`
- Hero layout, grid, media slot, price strip placement, sunbursts and their positions
- `--sun`, `--gradient-text`, `text-gradient-accent` and every non-headline use
- `src/lib/pricing-core.ts`, `package.json`, `bun.lock`
