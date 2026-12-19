-- built_sheets / built_sheet_rows (guided gang sheet builder).
-- ALREADY APPLIED on 2026-12-19 19:10:37 UTC through the Drizzle-based table tool.
-- Recorded in drizzle.__drizzle_migrations, NOT in supabase_migrations.schema_migrations.
-- This file is the canonical record of the change. Do not re-run it.
-- Statements are guarded with IF NOT EXISTS so an accidental run is a no-op.

CREATE TABLE IF NOT EXISTS public.built_sheets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.built_sheets TO service_role;
ALTER TABLE public.built_sheets ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.built_sheet_rows (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 built_sheet_id uuid NOT NULL REFERENCES public.built_sheets(id) ON DELETE CASCADE,
 upload_id uuid NOT NULL REFERENCES public.uploads(id) ON DELETE RESTRICT,
 qty integer NOT NULL,
 width_in numeric NOT NULL,
 height_in numeric NOT NULL,
 sort_order integer NOT NULL
);
GRANT ALL ON public.built_sheet_rows TO service_role;
ALTER TABLE public.built_sheet_rows ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS built_sheet_rows_sheet_idx ON public.built_sheet_rows(built_sheet_id, sort_order);
CREATE INDEX IF NOT EXISTS built_sheet_rows_upload_idx ON public.built_sheet_rows(upload_id);
