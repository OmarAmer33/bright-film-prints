# Current work
- [x] Guided builder computation, validation and tests (14 passed).
- [x] Three-step /builder, shared DPI badge and admin manifest code.
- [x] Server quote/save and checkout integration code.
- [x] built_sheets/built_sheet_rows applied 2026-12-19; RLS on, no policies, verified live.
- [x] Live checks 2026-12-19: real wizard run, wrong-claim rejection, mixed-field rejection, DIY + gang-sheet Stripe redirect, admin manifest, /upload both modes with all three DPI levels — passed.
- [ ] Open finding: wizard payload with claimed_breakdown missing is rejected with "Built sheets require a claimed sheet breakdown.", not the existing guard's text — waits on the owner's decision.
- [ ] Open decision: the migration tool adds drizzle-kit, drizzle-orm and postgres to package.json; reverted each time — waits on the owner's decision.
- [x] /builder verified on the published URL by the owner; linked into the site 2026-12-20 (not yet published).
- [ ] Open product decision (logged, not to be fixed without the owner): the builder cannot turn art 90°, so art wider than 21.875 in can only be ordered through single-design /upload. Retiring that flow would need rotate in the builder first.

# Launch sweep — test data from 2026-12-19 checks
Delete built_sheet_rows before uploads (restrict foreign key).
- orders: c3656257-9714-406a-9abf-8b95c198cf35 (2 items), 43e40798-20dd-4403-bc12-7054c5eb3038 (1 item); both status new, unpaid Stripe test sessions.
- built_sheets: 70bc41c3-ace0-4bb4-8959-727e3ce8a8bd (3 rows).
- uploads + stored files: 2056c543-295c-4182-acfb-0641a65518da (3dbb0d66-c1e1-4448-8b57-7fce3777b3ed.png), dcb339ef-6ceb-4ac1-95bd-ba9448795ea0 (cf4c73b0-d7bd-4627-ae2c-df819e1cc00c.png), 72c49c13-aba9-4a31-b00f-b99e0fb69d7f (28dfba39-059c-4a5c-9131-cead1b1e399d.png), 037ff00b-cc57-4911-9cd9-dc41e3cafa76 (d1758012-37ba-4a87-ab29-bfc9724e9b44.png).

Test data added 2026-12-19 (four /builder fixes, preview checks) — include in the launch sweep, built_sheet_rows first:
- built_sheets: 0c993aa6-332a-4539-b014-e4e7d0c66215 (1 row, uses upload b8522641-db41-45b9-98cf-e538966e420c).
- uploads + stored files: b8522641-db41-45b9-98cf-e538966e420c (png), 9c9c46b3-11af-4d56-a05a-89a3449744a8 (pdf, 4 x 6 in), 48290260-0b47-4e02-957b-aeafc5881b7e (pdf, deliberately unreadable), ba2662c7-b128-4d2b-92c7-dbb50b06e80d (png), 92928c81-6ec1-42e5-9c69-64b85c204964 (png), 9b9df816-931a-4ec3-aa4a-2d964554a4df (png), 57556a15-d7f6-487d-9643-886f5e19e599 (png).
- Not created by these checks, seen in the same window (owner's production run): built_sheets 6c7d6f12-b383-416b-a0e9-7ba16dd56faf, PDF upload 32a14523-899a-49b1-9d1e-27ad7469234a (no size stored).
- [ ] PDF fix on the published site: waits on a publish by the owner, then read the published logs for "readPdfDims".
