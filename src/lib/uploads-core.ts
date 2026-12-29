// Pure upload rules shared by the browser helper and the server. No I/O here.
// The server never trusts anything the browser says about a file beyond its
// declared type and size, and re-checks both against the stored object.

export const UPLOAD_BUCKET = "uploads";

const MIB = 1024 * 1024;

// 44 MB per linear foot (heaviest measured photographic rate at 22" x 300 DPI)
// x 30 ft = 1,320 MB, plus 25% headroom. Must equal the bucket's own limit.
export const MAX_IMAGE_BYTES = 1650 * MIB;
// PDFs are read whole in server memory to find their page size, so they stay small.
export const MAX_PDF_BYTES = 50 * MIB;
// Above this, previews use a storage-made thumbnail instead of the full file.
export const FULL_FILE_PREVIEW_MAX_BYTES = 20 * MIB;
// Storage's thumbnail maker refuses source files over 50 MB (measured: 49.9 MB
// worked, 51.0 MB answered "source image file is too large"). Above this there is
// no preview link and screens show a file-type tile.
export const THUMBNAIL_MAX_BYTES = 50_000_000;
// The edge in front of storage refuses any single request over 500 MiB
// (measured: 524,288,000 bytes accepted, 524,288,001 refused), so files go up in pieces.
export const UPLOAD_CHUNK_BYTES = 16 * MIB;
// A stored object must be completed within this window of being created.
export const COMPLETE_WINDOW_MS = 3 * 60 * 60 * 1000;
// Stored objects with no upload record are deleted once older than this.
export const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

export const UPLOAD_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "application/pdf": "pdf",
} as const;
export type UploadMime = keyof typeof UPLOAD_EXT;

export const UPLOAD_SIZE_COPY = "PNG or JPG up to 1.6 GB · PDF up to 50 MB";

export function isUploadMime(v: unknown): v is UploadMime {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(UPLOAD_EXT, v);
}

export function maxBytesFor(mime: UploadMime): number {
  return mime === "application/pdf" ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The only storage path an upload id may map to. Null for anything malformed. */
export function uploadPath(id: unknown, mime: unknown): string | null {
  if (typeof id !== "string" || !UUID.test(id) || !isUploadMime(mime)) return null;
  return `${id}.${UPLOAD_EXT[mime]}`;
}

export type UploadCheck = { ok: true; mime: UploadMime } | { ok: false; status: number; error: string };

/** Type and size rule, used before upload (declared values) and after (stored values). */
export function checkTypeAndSize(mime: unknown, size: unknown): UploadCheck {
  if (!isUploadMime(mime)) {
    return { ok: false, status: 415, error: "Unsupported file type. Use PNG, JPG, or PDF." };
  }
  if (typeof size !== "number" || !Number.isFinite(size) || !Number.isInteger(size) || size <= 0) {
    return { ok: false, status: 400, error: "That file is empty. Choose another file." };
  }
  if (size > maxBytesFor(mime)) {
    return {
      ok: false,
      status: 413,
      error:
        mime === "application/pdf"
          ? "That PDF is over 50 MB. Export the sheet as a PNG instead, or use a smaller PDF."
          : "That file is over 1.6 GB, which is larger than a full 30 ft sheet needs. Check the export size and try again.",
    };
  }
  return { ok: true, mime };
}

/** What the first bytes of a file really are, whatever its label says. */
export function sniffMime(b: Uint8Array): UploadMime | null {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  return null;
}
