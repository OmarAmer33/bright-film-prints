# Plan: revert the headline gradient, then make large gang sheet uploads work

Nothing is published by this plan.

## Item 0 — revert the gradient (own commit, done first)

- Restore `src/styles.css` and `src/routes/index.tsx` from commit `7438403` (file restore, not a history rewrite). That removes `--gradient-text-headline`, its comment and the `@utility text-gradient-headline` block (11 lines) and puts `text-gradient-accent` back on the headline span (1 line). I confirmed those 12 lines are the only differences between `7438403` and today in these two files.
- Bucket limits are not touched by this step.
- Proof shown in the report: `git diff 7438403 -- src/styles.css src/routes/index.tsx` printing nothing, with its exit code.
- The two contrast figures are recorded as accepted and will not be raised again.

## Item 1 — large uploads

### What I measured for this plan

| Question | Result |
| --- | --- |
| Can storage return only the start of a file? | Yes. Asking for the first 64 KB of the 47.2 MB test PNG returned exactly 65,536 bytes (`206`, `content-range: bytes 0-65535/47202515`) and the existing reader got 6600 × 2383 from it. |
| What sits in front of storage? | A Cloudflare edge (`server: cloudflare`). Edges like this often cap the size of one request. I have not measured the cap; the earlier 60 MB rejection came from the bucket limit and proves nothing about it. |
| Signed upload targets | Supported by the installed storage client. One path each, cannot overwrite, valid for 2 hours. The 2 hours is fixed by storage and cannot be shortened. |
| Current bucket | 50 MB cap, PNG / JPEG / PDF only, 64 objects, about 173 MB in total. Visitors have no direct access; only the server can read or write. |
| Platform ceilings | One file: 2 GB project-wide by default, raisable to 5 GB. Total storage: no fixed quota documented; stored files and transfer are billed as Cloud usage, with no per-GB rate published. |

### Approach

Signed direct-to-storage upload, as you outlined. I looked for something better and did not find it: any route through the app's server keeps the memory ceiling.

```text
browser                      server                         storage
  | 1. start {type, size} ---->|  checks type + size, makes id
  |<--- id, one-path target ---|  path = <id>.<ext>
  | 2. file bytes ------------------------------------------>|
  | 3. complete {id, type} --->|  object info + first bytes <-|
  |                            |  verifies, reads size, writes row
  |<--- same response as today-|
```

**Step 0 of the build is a probe that decides the transport.** After raising the cap I send synthetic files of 150 MB, 600 MB, 1,320 MB and 1,650 MB to a signed target from the sandbox.

- If single requests pass at full size: one request per file, with a progress bar.
- If the edge refuses large single requests: storage's chunked resumable protocol (6 MB pieces, resumes after a dropped connection), written by hand with the browser's own requests, so no new package. If that turns out to need a package, I stop and tell you before touching `package.json`.

I will report which one the probe selected and the status codes behind it. My expectation is the chunked route; it is also the better experience for a 20-minute upload.

### How each constraint is met

1. **Server-authoritative size.** `complete` accepts only an id and a file type. Width and height come from bytes the server itself reads from the stored object. Nothing in `pricing-core.ts`, the claimed-breakdown guard, `sheet-length.server.ts` or `builder.server.ts` changes; DPI continues to be worked out from the stored pixel size.
2. **No whole-file download.** PNG: first 64 KB (24 bytes are needed). JPEG: 64 KB, then 1 MB, then 8 MB if the size marker sits behind a large embedded colour profile; unreadable after that. The existing reader already returns "unknown" on a cut-off buffer, so `image-dims.server.ts` is used unchanged. PDF: fetched whole, and therefore kept at 50 MB (the page-size reader runs in server memory). A 1.3 GB PNG costs 64 KB to measure.
3. **Scoped and safe.**
   - The server builds the path from a fresh random id plus the extension for the declared type. The client never sends a path.
   - The row's id is that same id, so the primary key guarantees one row per file; a repeated `complete` returns the existing row instead of making a second.
   - Before any row is written, `complete` checks: the object exists in `uploads` at exactly that path; its recorded type is on the allow-list and matches the extension; its first bytes really are PNG, JPEG or PDF (the bucket only checks the type the browser claims); its size is within the cap; it was created within the last 3 hours.
   - A failed check deletes the object and writes no row.
   - No new table and no new secret are needed for this, so no migration.
4. **New cap: 1,650 MB.** Your heaviest measured rate, 44 MB per foot, times the 30 ft maximum is 1,320 MB; plus 25% headroom is 1,650 MB. It sits under the 2 GB project-wide default, so the project-wide limit should not need raising. If the bucket change is refused as above the project limit, I raise the project limit to 2 GB and report it. PDFs stay at 50 MB, enforced at `start` and again at `complete`.
5. **All three paths.** One shared browser helper replaces the transport in `DropZone` (both `/upload` modes) and `DesignUploader` (`/builder`). The response keeps today's fields, so nothing downstream changes. The builder still uploads files one after another. "Up to 50 MB" copy is updated in both places.
6. **Failure and abandoned files.**
   - No row exists until `complete` succeeds, so a failed upload cannot leave a stale row.
   - The customer sees a plain message with a "Try again" action; retry requests a new target (or resumes, on the chunked route).
   - Leaving the page mid-upload gets a browser warning.
   - Files that reach storage but are never completed: a daily cleanup deletes objects older than 24 hours that have no row. I will read the platform's scheduling guide before building it; if scheduling needs something this project lacks, the fallback is running the same cleanup at the start of each new upload, and I will say which was used.

### Previews (a side effect that must be handled)

Today the cart and the builder show a thumbnail by loading the full stored file. For a 1 GB file that would download 1 GB. For files over 20 MB the server returns no preview link and the builder shows a "PNG" tile like the existing "PDF" tile. Smaller files behave as now.

### Your questions

- **Old route:** remove it. Two routes that write upload records are two places for size-reading to drift, and the old one is the weak point. The builder's small files go through the new path with two tiny extra requests each. It is removed only after the checks below pass.
- **Realistic maximum at 300 DPI, photographic:** the full 30 ft, at anything up to 55 MB per foot (1,650 ÷ 30). Conditional on the probe.
- **Ingest limits that could still bite:** (a) the edge's per-request cap, unmeasured — the probe settles it; (b) the 2-hour target lifetime: 1,650 MB within 2 hours needs about 1.8 Mbit/s sustained, and I do not know whether storage enforces the lifetime at the start or throughout; (c) total storage cost — 100 full-size sheets is 165 GB with no published per-GB rate.
- **What cannot be verified without a real large file, and how I cover it:** full-size ingest and the cap boundary. I generate files with a genuine PNG header declaring 6,600 × 108,000 px and filler up to the target size — valid for ingest and for size reading, not a printable image. Sandbox runs at 150 / 600 / 1,320 / 1,650 MB plus one just over the cap that must be refused; then one 300 MB upload through the real `/upload?mode=wholesaler` screen in a browser. **Not coverable:** a customer's home connection (speed, drops over 20+ minutes), and a real photographic 30 ft export from design software. I recommend one real file from the owner before launch.

### Checks, in order (a failure stops the run)

1. Item 0 diff against `7438403` is empty.
2. Probe results and the transport chosen.
3. Bucket read-back: 1,650 MB, three types.
4. Size reading from stored bytes: PNG, JPEG (including one with a large colour profile), PDF, through all three screens; pixel sizes match the files.
5. Tampering: `complete` with an unknown id, another extension, a text file labelled PNG, an over-size file, and a second `complete` — no extra row, bad object deleted.
6. Interrupted upload, then retry: no row from the failed attempt, one row after success.
7. Existing price guard: the two known prices unchanged (35 @ 4×4 = $19.99; 501 scenario = $170.98); a tampered breakdown still rejected at checkout.
8. Cleanup removes an aged orphan and leaves files that have rows.
9. Unit tests for the path, type and cap rules beside the existing tests; `bun test`; clean build.
10. Illustration regression check (200 ms over two loops) as a must-not-change proof.
11. All test files removed through the storage API; any that cannot be removed listed.
12. `git diff --exit-code -- package.json bun.lock`, last.

## Technical details

- New: `src/lib/uploads-core.ts` (pure rules: allowed types, extension map, per-type caps, signature sniffing), `src/lib/uploads.server.ts` (target creation, object verification, ranged read, row insert, cleanup), `src/routes/api/uploads.start.ts`, `src/routes/api/uploads.complete.ts`, `src/lib/upload-client.ts`.
- Changed: `DropZone.tsx`, `DesignUploader.tsx` (transport, copy, large-file tile). Removed: `src/routes/api/uploads.upload.ts`.
- Storage: `storage_update_bucket(name="uploads", file_size_limit="1650MB")`; MIME list unchanged.
- Ranged read: direct request to the object endpoint with a `Range` header using the server's own credentials.
- Untouched: `pricing-core.ts`, `image-dims.server.ts`, `GangSheetIllustration.tsx`, `gang-sheet-layouts.ts`, `src/styles.css` after Item 0, the hero, `package.json`, `bun.lock`, the database schema.

## Decisions for you

1. **Cap of 1,650 MB** — confirm, or give a different headroom.
2. **Retention.** Every upload record today is unattached to an order, and at these sizes that costs real storage. The plan only cleans files with no record. Deleting never-ordered uploads after some number of days is your call; not built here.
3. **PDF stays at 50 MB** — confirm that is acceptable for the wholesaler flow.
