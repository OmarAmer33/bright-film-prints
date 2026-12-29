import { useRef, useState } from "react";
import { UploadError, uploadFile, type UploadResult, type UploadSession } from "@/lib/upload-client";
import { UPLOAD_SIZE_COPY } from "@/lib/uploads-core";

export type { UploadResult };

export function DropZone({
  onUploaded,
  current,
}: {
  onUploaded: (r: UploadResult) => void;
  current: UploadResult | null;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  // The file that failed, and where it stopped, so "Try again" can continue it.
  const [failed, setFailed] = useState<{ file: File; session: UploadSession | null } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File, resume: UploadSession | null = null) {
    if (busy) return;
    setError(null);
    setFailed(null);
    setProgress(0);
    setBusy(true);
    try {
      onUploaded(await uploadFile(file, { onProgress: setProgress, resume }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      setFailed({ file, session: e instanceof UploadError ? e.session : null });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void upload(f);
        }}
        className={
          "flex cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed bg-paper px-6 py-10 text-center transition-colors " +
          (dragging
            ? "border-ember bg-dawn/40"
            : "border-line hover:border-stone/60 hover:bg-dawn/30")
        }
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
        {busy ? (
          <div className="w-full max-w-sm">
            <p className="font-mono text-sm text-ink/70" aria-live="polite">
              Uploading… {Math.floor(progress * 100)}%
            </p>
            <progress
              className="mt-3 h-2 w-full accent-ink"
              aria-label="Upload progress"
              max={1}
              value={progress}
            />
            <p className="mt-2 text-xs text-stone">Keep this page open until it finishes.</p>
          </div>
        ) : current ? (
          <>
            <p className="font-mono text-sm text-ink">
              ✓ {current.mime.split("/")[1]?.toUpperCase()} uploaded
              {current.width_px && current.height_px
                ? ` · ${current.width_px}×${current.height_px}px`
                : ""}
            </p>
            <p className="mt-1 text-xs text-stone">Click or drop to replace</p>
          </>
        ) : (
          <>
            <p className="text-lg text-ink">Drop your art here, or click to choose</p>
            <p className="mt-2 text-sm text-stone">{UPLOAD_SIZE_COPY}</p>
          </>
        )}
      </label>
      {error && (
        <div role="alert" className="mt-2">
          <p className="font-mono text-sm text-ember">{error}</p>
          {failed && (
            <button
              type="button"
              className="mt-2 rounded-pill border border-ink px-4 py-1.5 text-sm font-medium text-ink hover:bg-ink hover:text-paper"
              onClick={() => void upload(failed.file, failed.session)}
            >
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
