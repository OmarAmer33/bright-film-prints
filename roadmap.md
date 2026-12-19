# Current work
- [x] Guided builder computation, validation and tests (14 passed).
- [x] Three-step /builder, shared DPI badge and admin manifest code.
- [x] Server quote/save and checkout integration code.
- [x] built_sheets/built_sheet_rows applied 2026-12-19; RLS on, no policies, verified live.
- [x] Live checks 2026-12-19: real wizard run, wrong-claim rejection, mixed-field rejection, DIY + gang-sheet Stripe redirect, admin manifest, /upload both modes with all three DPI levels — passed.
- [ ] Open finding: wizard payload with claimed_breakdown missing is rejected with "Built sheets require a claimed sheet breakdown.", not the existing guard's text — waits on the owner's decision.
- [ ] Open decision: the migration tool adds drizzle-kit, drizzle-orm and postgres to package.json; reverted each time — waits on the owner's decision.
- [ ] Verify /builder by published URL — waits on publishing.

# Launch sweep — test data from 2026-12-19 checks
Delete built_sheet_rows before uploads (restrict foreign key).
- orders: c3656257-9714-406a-9abf-8b95c198cf35 (2 items), 43e40798-20dd-4403-bc12-7054c5eb3038 (1 item); both status new, unpaid Stripe test sessions.
- built_sheets: 70bc41c3-ace0-4bb4-8959-727e3ce8a8bd (3 rows).
- uploads + stored files: 2056c543-295c-4182-acfb-0641a65518da (3dbb0d66-c1e1-4448-8b57-7fce3777b3ed.png), dcb339ef-6ceb-4ac1-95bd-ba9448795ea0 (cf4c73b0-d7bd-4627-ae2c-df819e1cc00c.png), 72c49c13-aba9-4a31-b00f-b99e0fb69d7f (28dfba39-059c-4a5c-9131-cead1b1e399d.png), 037ff00b-cc57-4911-9cd9-dc41e3cafa76 (d1758012-37ba-4a87-ab29-bfc9724e9b44.png).
