import { createFileRoute } from "@tanstack/react-router";
import { createUploadTarget } from "@/lib/uploads.server";

// Step 1 of an upload: hand the browser a target for one new storage path.
export const Route = createFileRoute("/api/uploads/start")({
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
        const result = await createUploadTarget(b["mime"], b["size"]);
        if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
        const { ok: _ok, ...target } = result;
        return Response.json(target, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
