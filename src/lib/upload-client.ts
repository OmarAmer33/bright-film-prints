// Browser side of uploads: ask the server for a target, send the file straight
// to storage in pieces, then ask the server to confirm and measure it.
import { UPLOAD_CHUNK_BYTES, checkTypeAndSize } from "./uploads-core";

export type UploadResult = {
  id: string;
  path: string;
  signed_url: string | null;
  width_px: number | null;
  height_px: number | null;
  width_in: number | null;
  height_in: number | null;
  mime: string;
};

/** Where an interrupted upload stopped, so "Try again" continues instead of restarting. */
export type UploadSession = { file: File; id: string; mime: string; token: string; location: string };

export class UploadError extends Error {
  session: UploadSession | null;
  constructor(message: string, session: UploadSession | null = null) {
    super(message);
    this.name = "UploadError";
    this.session = session;
  }
}

const INTERRUPTED = "The upload was interrupted. Check your connection, then try again — it will continue from where it stopped.";
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));
const apikey = () => String(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "");
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new UploadError("We couldn't reach the server. Check your connection and try again.");
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !json) throw new UploadError(json?.error || "Upload failed. Please try again.");
  return json;
}

function tusHeaders(token: string): Record<string, string> {
  return { apikey: apikey(), "x-signature": token, "Tus-Resumable": "1.0.0" };
}

/** Sends one piece; resolves with the new offset storage reports. */
function sendPiece(location: string, token: string, offset: number, piece: Blob, onSent: (n: number) => void): Promise<number> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PATCH", location);
    for (const [k, v] of Object.entries(tusHeaders(token))) xhr.setRequestHeader(k, v);
    xhr.setRequestHeader("Upload-Offset", String(offset));
    xhr.setRequestHeader("Content-Type", "application/offset+octet-stream");
    xhr.upload.onprogress = e => onSent(e.loaded);
    xhr.onload = () => {
      const next = Number(xhr.getResponseHeader("Upload-Offset"));
      if (xhr.status === 204 && Number.isFinite(next) && next > offset) resolve(next);
      else reject(new Error(`piece ${xhr.status}`));
    };
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => reject(new Error("network"));
    xhr.send(piece);
  });
}

/** How much of the file storage already holds; null when the session is gone. */
async function storedOffset(location: string, token: string): Promise<number | null> {
  try {
    const res = await fetch(location, { method: "HEAD", headers: tusHeaders(token) });
    const off = Number(res.headers.get("Upload-Offset"));
    return res.ok && Number.isFinite(off) ? off : null;
  } catch {
    return null;
  }
}

async function openSession(file: File): Promise<UploadSession> {
  const target = await postJson<{ id: string; path: string; token: string; endpoint: string; bucket: string }>(
    "/api/uploads/start",
    { mime: file.type, size: file.size },
  );
  const meta = [
    `bucketName ${b64(target.bucket)}`,
    `objectName ${b64(target.path)}`,
    `contentType ${b64(file.type)}`,
    `cacheControl ${b64("3600")}`,
  ].join(",");
  let res: Response;
  try {
    res = await fetch(target.endpoint, {
      method: "POST",
      headers: { ...tusHeaders(target.token), "Upload-Length": String(file.size), "Upload-Metadata": meta, "x-upsert": "false" },
    });
  } catch {
    throw new UploadError("We couldn't reach storage. Check your connection and try again.");
  }
  const location = res.headers.get("Location");
  if (res.status !== 201 || !location) {
    throw new UploadError(res.status === 413 ? "That file is too large to upload." : "We couldn't start the upload. Please try again.");
  }
  return { file, id: target.id, mime: file.type, token: target.token, location: new URL(location, target.endpoint).toString() };
}

export async function uploadFile(
  file: File,
  opts: { onProgress?: (fraction: number) => void; resume?: UploadSession | null } = {},
): Promise<UploadResult> {
  const check = checkTypeAndSize(file.type, file.size);
  if (!check.ok) throw new UploadError(check.error);
  const report = (sent: number) => opts.onProgress?.(Math.min(1, sent / file.size));

  let session: UploadSession | null = null;
  let offset = 0;
  if (opts.resume && opts.resume.file === file) {
    const at = await storedOffset(opts.resume.location, opts.resume.token);
    if (at !== null) { session = opts.resume; offset = at; }
  }
  if (!session) session = await openSession(file);
  report(offset);

  let failures = 0;
  while (offset < file.size) {
    const from = offset;
    try {
      offset = await sendPiece(session.location, session.token, from, file.slice(from, from + UPLOAD_CHUNK_BYTES), n => report(from + n));
      failures = 0;
    } catch {
      failures++;
      if (failures > 3) throw new UploadError(INTERRUPTED, session);
      await wait(1000 * failures);
      const at = await storedOffset(session.location, session.token);
      if (at !== null) offset = at; // a 404 here can also mean the last piece landed and the file is complete
      else if (from + UPLOAD_CHUNK_BYTES >= file.size) break;
    }
    report(offset);
  }

  try {
    return await postJson<UploadResult>("/api/uploads/complete", { id: session.id, mime: session.mime });
  } catch (e) {
    throw new UploadError(e instanceof Error ? e.message : "Upload failed. Please try again.");
  }
}
