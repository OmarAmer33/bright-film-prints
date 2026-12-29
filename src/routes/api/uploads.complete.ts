import { createFileRoute } from "@tanstack/react-router";
import { completeUpload } from "@/lib/uploads.server";

// Step 3 of an upload: the server checks the stored file and measures it itself.
// Only an id and a type are read from the request; never a path or a size.
export const Route = createFileRoute("/api/uploads/complete")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        const b = (body ?? {}) as Record<string, unknown>;
        const result = await completeUpload(b["id"], b["mime"]);
        if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
        const { ok: _ok, ...upload } = result;
        return Response.json(upload, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
