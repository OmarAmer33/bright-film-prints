# Complete the schema history in supabase/migrations

## Option taken

A revised option 1: add the idempotent SQL to `supabase/migrations/`, delete the two dead files (`drizzle.config.ts`, `drizzle/schema.ts`), keep `drizzle/migrations/` with its `meta/` directory untouched, and explain that directory with a README. Nothing is run against the database.

## How `supabase/migrations/` is tracked, and the evidence

Applied changes are recorded in the database, in `supabase_migrations.schema_migrations` (a version and a name, no file hash). The files in the folder are a record only. Nothing replays the folder: a file added there is applied only when someone explicitly asks for it to be applied. Adding a file will not cause a re-apply.

Evidence gathered this turn:

- Lovable's documentation (Database migrations, "How migrations run"; Git sync, "Backend files in your commits"): a manually added file under `supabase/migrations/` is not run on git sync and is applied only on request; the tracking table stores version and name, no hash; editing or deleting a file does not undo anything.
- The live tracking table has 13 rows for the 13 files, but 11 of the 13 recorded versions differ from the file names by 2 to 3 seconds (for example the table holds `20260628164139`, the file is `20260628164142_...`). If anything reconciled file names against that table, those 11 files would already have been re-applied. They have not been.
- The repository has no CI folder and no package script that runs migrations.
- `built_sheets` / `built_sheet_rows` are recorded only in `drizzle.__drizzle_migrations` (one row, 1797707437616 = 2026-12-19 19:10:37 UTC). They have no row in `supabase_migrations.schema_migrations`, and none will be added.
- The table tool's history check, run this turn, reports the Drizzle history consistent: 1 applied entry, no findings. Keeping `drizzle/migrations/` byte-for-byte keeps it that way.

The new file is idempotent so that even a manual run against this database would be a no-op.

## File changes, in this order

1. Create `supabase/migrations/20261219191037_<new uuid>.sql` (timestamp = the moment it was actually applied; name follows the existing `timestamp_uuid.sql` convention). Same statements as the applied file, same order, with only these guards added:
   - `CREATE TABLE IF NOT EXISTS` for both tables
   - `CREATE INDEX IF NOT EXISTS` for both indexes
   - `GRANT ALL ... TO service_role` and `ENABLE ROW LEVEL SECURITY` unchanged (already safe to repeat)
   - Header comment: applied 2026-12-19 through the Drizzle-based table tool, recorded in `drizzle.__drizzle_migrations`, not in `supabase_migrations.schema_migrations`; do not re-run.
2. Verify the new file exists and its statements match the applied file apart from the guards and the header.
3. Add `drizzle/migrations/README.md`, four lines:
   - These files exist only to keep `drizzle.__drizzle_migrations` consistent with the Drizzle-based table tool.
   - The canonical copy of this migration is `supabase/migrations/20261219191037_<uuid>.sql` (the real file name).
   - Do not edit, delete or re-run anything in this directory.
4. Delete `drizzle.config.ts`.
5. Delete `drizzle/schema.ts`.

Kept exactly as they are: `drizzle/migrations/0000_create_built_sheets.sql`, `drizzle/migrations/meta/_journal.json`, `drizzle/migrations/meta/0000_snapshot.json`.

Not touched: `package.json`, `bun.lock`, `src/integrations/supabase/types.ts`, every other source file, `roadmap.md`, the database. No publish.

## Checks before reporting

- `git diff --stat` lists only two additions (the SQL file, the README) and two deletions (`drizzle.config.ts`, `drizzle/schema.ts`); the three kept Drizzle files show no diff.
- No remaining reference to `drizzle-kit` anywhere in the repository.
- Build entry clean; the 14 builder tests still pass.
- Table tool's history check re-run after the commit: still consistent, 1 applied entry, no findings. If it reports anything else, I stop and report it.
- Read-only query: both tables present, RLS on, no policies, `built_sheet_rows` still 3 rows, both tracking tables unchanged.
- Last step: `git diff --exit-code -- package.json bun.lock`.

## Points to be aware of

1. The standing project rule says not to leave a `drizzle/` directory. This plan deliberately leaves `drizzle/migrations/` as an explained exception; the written rule will then disagree with the repository until you amend it. I am not editing the rule in this task.
2. The table tool is Drizzle-based. The next table change will recreate `drizzle.config.ts`, `drizzle/schema.ts` and the three packages; those get removed again and the new SQL copied into `supabase/migrations/` the same way.
3. Migration folders are platform-managed, so the write into `supabase/migrations/` may be refused. If it is, I stop and report with nothing deleted, rather than write it another way.
