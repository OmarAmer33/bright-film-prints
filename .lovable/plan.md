# Consolidate schema history into supabase/migrations

## Option taken

Option 1: move the SQL into `supabase/migrations/`, made idempotent, and delete `drizzle.config.ts`, `drizzle/schema.ts` and `drizzle/migrations/` including `meta/`. Nothing is run against the database.

## How `supabase/migrations/` is tracked, and the evidence

Applied changes are recorded in the database, in `supabase_migrations.schema_migrations` (a version and a name, no file hash). The files in the folder are a record only. Nothing replays the folder: a file added there is applied only when someone explicitly asks for it to be applied. Adding a file will not cause a re-apply.

Evidence gathered this turn:

- Lovable's documentation (Database migrations, "How migrations run"; Git sync, "Backend files in your commits"): a manually added file under `supabase/migrations/` is not run on git sync and is applied only on request; the tracking table stores version and name, no hash; editing or deleting a file does not undo anything.
- The live tracking table has 13 rows for the 13 files, but 11 of the 13 recorded versions differ from the file names by 2 to 3 seconds (for example the table holds `20260628164139`, the file is `20260628164142_...`). If anything reconciled file names against that table, those 11 files would already have been re-applied. They have not been.
- The repository has no CI folder and no package script that runs migrations.
- `built_sheets` / `built_sheet_rows` are recorded only in `drizzle.__drizzle_migrations` (one row, 1797707437616 = 2026-12-19 19:10:37 UTC). They have no row in `supabase_migrations.schema_migrations`, and under the no-database-changes constraint none will be added.

Because the moved file will have no row in the Supabase tracking table, the one way it could ever be re-run is someone pointing the Supabase CLI at this database by hand. The file is made idempotent so that even that is a no-op.

## File changes

1. Create `supabase/migrations/20261219191037_<new uuid>.sql` (timestamp = the moment it was actually applied; name follows the existing `timestamp_uuid.sql` convention). Contents: the same statements as the applied file, in the same order, with only these guards added:
   - `CREATE TABLE IF NOT EXISTS` for both tables
   - `CREATE INDEX IF NOT EXISTS` for both indexes
   - `GRANT ALL ... TO service_role` and `ENABLE ROW LEVEL SECURITY` unchanged (already safe to repeat)
   - A header comment: applied 2026-12-19 through the Drizzle-based tool, recorded in `drizzle.__drizzle_migrations`, not in `supabase_migrations.schema_migrations`; do not re-run.
2. Delete `drizzle.config.ts`.
3. Delete `drizzle/schema.ts`.
4. Delete `drizzle/migrations/0000_create_built_sheets.sql`, `drizzle/migrations/meta/_journal.json`, `drizzle/migrations/meta/0000_snapshot.json`, leaving no `drizzle/` directory.

Not touched: `package.json`, `bun.lock`, `src/integrations/supabase/types.ts`, every other source file, `roadmap.md`, the database. No publish.

## Checks before reporting

- `git diff --stat` lists only the one new file and the five deletions.
- No remaining reference to `drizzle` outside `roadmap.md`.
- Build entry clean; the 14 builder tests still pass.
- Read-only query: both tables still present, RLS on, no policies, `built_sheet_rows` still 3 rows, both tracking tables unchanged.
- Last step: `git diff --exit-code -- package.json bun.lock`.

## Risks to weigh

1. The database keeps one row in `drizzle.__drizzle_migrations` whose file will no longer exist. The table tool checked the history just now and reports it consistent (1 applied entry, no findings). After the deletion it may report the applied entry as missing its file, and may offer to restore the deleted files from git or refuse the next table change until that is resolved. I cannot test this without doing the deletion. Removing that row would be a live database change, so it is out of scope here.
2. The table tool is Drizzle-based. The next table change will recreate `drizzle.config.ts`, `drizzle/` and the three packages, and the same move-and-delete will be needed again, as your project rules already require.
3. Migration folders are platform-managed and the write into `supabase/migrations/` may be refused. If it is, I stop and report rather than write it another way; in that case nothing is deleted either, so history is never left without the SQL.
4. Order of work: the new file is written and verified first, deletions second, so the SQL always exists in at least one place.
