// Server side of direct-to-storage uploads. The browser sends file bytes
// straight to storage; this module hands out a one-path target, then verifies
// the stored object and measures it itself before any upload record exists.
import { readImageDims, readPdfDims } from "./image-dims.server";
import {
  COMPLETE_WINDOW_MS,
  FULL_FILE_PREVIEW_MAX_BYTES,
  ORPHAN_AGE_MS,
  THUMBNAIL_MAX_BYTES,
  UPLOAD_BUCKET,
  checkTypeAndSize,
  sniffMime,
  uploadPath,
  type UploadMime,
} from "./uploads-core";

export type UploadFailure = { ok: false; status: number; error: string };
export type UploadTarget = { ok: true; id: string; path: string; token: string; endpoint: string; bucket: string };
export type CompletedUpload = {
  ok: true;
  id: string;
  path: string;
  signed_url: string | null;
  width_px: number | null;
  height_px: number | null;
  width_in: number | null;
  height_in: number | null;
  mime: UploadMime;
};

const fail = (status: number, error: string): UploadFailure => ({ ok: false, status, error });
const GENERIC = "We couldn't confirm that upload. Please try again.";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Step 1: a target for exactly one new path. The path is made here, never by the caller. */
export async function createUploadTarget(mime: unknown, size: unknown): Promise<UploadTarget | UploadFailure> {
  const check = checkTypeAndSize(mime, size);
  if (!check.ok) return check;
  const id = crypto.randomUUID();
  const path = uploadPath(id, check.mime);
  if (!path) return fail(500, GENERIC);
  const db = await admin();
  const { data, error } = await db.storage.from(UPLOAD_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[upload] could not create target", error);
    return fail(500, "We couldn't start the upload. Please try again.");
  }
  const base = process.env["SUPABASE_URL"];
  if (!base) return fail(500, "We couldn't start the upload. Please try again.");
  return { ok: true, id, path, token: data.token, endpoint: `${base}/storage/v1/upload/resumable/sign`, bucket: UPLOAD_BUCKET };
}

/** First `bytes` bytes of a stored object, without downloading the rest. */
async function readStart(path: string, bytes: number): Promise<Uint8Array | null> {
  const db = await admin();
  const { data, error } = await db.storage.from(UPLOAD_BUCKET).createSignedUrl(path, 60);
  if (error || !data) return null;
  const res = await fetch(data.signedUrl, { headers: { Range: `bytes=0-${bytes - 1}` } });
  if (res.status !== 206) {
    // A full-body answer would mean reading the whole file: refuse rather than do that.
    await res.body?.cancel();
    return null;
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function previewUrl(path: string, mime: UploadMime, size: number): Promise<string | null> {
  const big = mime !== "application/pdf" && size > FULL_FILE_PREVIEW_MAX_BYTES;
  if (big && size > THUMBNAIL_MAX_BYTES) return null;
  const db = await admin();
  const { data, error } = await db.storage
    .from(UPLOAD_BUCKET)
    .createSignedUrl(path, 60 * 60 * 24, big ? { transform: { width: 320, height: 320, resize: "contain" } } : undefined);
  if (error) console.error("[upload] sign error", error);
  return data?.signedUrl ?? null;
}

async function discard(path: string) {
  const db = await admin();
  const { error } = await db.storage.from(UPLOAD_BUCKET).remove([path]);
  if (error) console.error("[upload] could not remove rejected object", path, error);
}

type Row = { id: string; file_url: string; width_px: number | null; height_px: number | null; width_in: number | null; height_in: number | null };
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

async function existingRow(id: string): Promise<Row | null> {
  const db = await admin();
  const { data } = await db.from("uploads").select("id, file_url, width_px, height_px, width_in, height_in").eq("id", id).maybeSingle();
  return data ? { ...data, width_in: num(data.width_in), height_in: num(data.height_in) } : null;
}

/**
 * Step 3: verify the stored object, measure it from its own bytes and write the
 * upload record. Accepts only an id and a type; sizes never come from the caller.
 */
export async function completeUpload(id: unknown, mime: unknown): Promise<CompletedUpload | UploadFailure> {
  const path = uploadPath(id, mime);
  if (!path) return fail(400, GENERIC);
  const uploadId = id as string;
  const declared = mime as UploadMime;
  const db = await admin();

  const { data: info, error: infoErr } = await db.storage.from(UPLOAD_BUCKET).info(path);
  if (infoErr || !info) return fail(404, "We couldn't find that upload. Please try again.");
  const size = Number(info.size);
  const created = Date.parse(String(info.createdAt ?? ""));

  // Repeat call for an upload already recorded: return the same record, make nothing new.
  const prior = await existingRow(uploadId);
  if (prior) {
    if (prior.file_url !== path) return fail(400, GENERIC);
    return { ok: true, id: prior.id, path, signed_url: await previewUrl(path, declared, size), width_px: prior.width_px, height_px: prior.height_px, width_in: prior.width_in, height_in: prior.height_in, mime: declared };
  }

  if (!Number.isFinite(created) || Date.now() - created > COMPLETE_WINDOW_MS) {
    return fail(410, "That upload expired before it was confirmed. Please upload the file again.");
  }
  const check = checkTypeAndSize(info.contentType, size);
  if (!check.ok || check.mime !== declared) {
    await discard(path);
    return check.ok ? fail(415, "Unsupported file type. Use PNG, JPG, or PDF.") : check;
  }

  let head = await readStart(path, 64 * 1024);
  if (!head) return fail(502, GENERIC);
  if (sniffMime(head) !== declared) {
    await discard(path);
    return fail(415, "That file isn't a valid PNG, JPG or PDF. Save it again and upload that copy.");
  }

  let dims: { width: number; height: number } | null = null;
  let pdfDims: { width_in: number; height_in: number } | null = null;
  if (declared === "application/pdf") {
    const { data: blob, error: dlErr } = await db.storage.from(UPLOAD_BUCKET).download(path);
    if (dlErr || !blob) return fail(502, GENERIC);
    pdfDims = await readPdfDims(new Uint8Array(await blob.arrayBuffer()));
  } else {
    dims = readImageDims(head, declared);
    // A JPEG's size marker can sit behind a large embedded colour profile.
    for (const more of [1024 * 1024, 8 * 1024 * 1024]) {
      if (dims || declared !== "image/jpeg" || size <= head.length) break;
      const next = await readStart(path, more);
      if (!next) break;
      head = next;
      dims = readImageDims(head, declared);
    }
  }

  const { data: row, error: insertErr } = await db
    .from("uploads")
    .insert({
      id: uploadId,
      file_url: path,
      width_px: dims?.width ?? null,
      height_px: dims?.height ?? null,
      width_in: pdfDims?.width_in ?? null,
      height_in: pdfDims?.height_in ?? null,
      status: "pending",
    })
    .select("id")
    .single();
  if (insertErr || !row) {
    // Two confirmations raced: the primary key let exactly one through.
    const raced = insertErr?.code === "23505" ? await existingRow(uploadId) : null;
    if (!raced || raced.file_url !== path) {
      console.error("[upload] insert error", insertErr);
      return fail(500, "We couldn't save that upload. Please try again.");
    }
    return { ok: true, id: raced.id, path, signed_url: await previewUrl(path, declared, size), width_px: raced.width_px, height_px: raced.height_px, width_in: raced.width_in, height_in: raced.height_in, mime: declared };
  }

  return {
    ok: true,
    id: row.id,
    path,
    signed_url: await previewUrl(path, declared, size),
    width_px: dims?.width ?? null,
    height_px: dims?.height ?? null,
    width_in: pdfDims?.width_in ?? null,
    height_in: pdfDims?.height_in ?? null,
    mime: declared,
  };
}

/**
 * Deletes stored objects older than 24 hours that have no upload record
 * (uploads that reached storage but were never confirmed). Objects with a
 * record are never touched, whether or not they were ordered.
 */
export async function sweepOrphanUploads(now = Date.now()): Promise<{ scanned: number; deleted: number; failed: number }> {
  const db = await admin();
  const cutoff = now - ORPHAN_AGE_MS;
  const PAGE = 200;
  let offset = 0, scanned = 0, deleted = 0, failed = 0;
  for (let page = 0; page < 25; page++) {
    const { data: items, error } = await db.storage.from(UPLOAD_BUCKET).list("", { limit: PAGE, offset, sortBy: { column: "created_at", order: "asc" } });
    if (error || !items || items.length === 0) break;
    const old = items.filter(i => i.id && Date.parse(i.created_at ?? "") < cutoff);
    scanned += old.length;
    let removedHere = 0;
    if (old.length) {
      const names = old.map(i => i.name);
      const { data: rows, error: rowsErr } = await db.from("uploads").select("file_url").in("file_url", names);
      if (rowsErr || !rows) break; // never delete on an unknown answer
      const kept = new Set(rows.map(r => r.file_url));
      const orphans = names.filter(n => !kept.has(n));
      if (orphans.length) {
        const { error: rmErr } = await db.storage.from(UPLOAD_BUCKET).remove(orphans);
        if (rmErr) failed += orphans.length;
        else { deleted += orphans.length; removedHere = orphans.length; }
      }
    }
    if (old.length < items.length || items.length < PAGE) break; // reached files newer than the cutoff
    offset += items.length - removedHere;
  }
  return { scanned, deleted, failed };
}
