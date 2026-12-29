import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { sweepOrphanUploads } from "@/lib/uploads.server";

// Daily scheduled cleanup of stored files that never got an upload record.
export const Route = createFileRoute("/api/public/uploads/sweep")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const result = await sweepOrphanUploads();
        console.log("[upload] orphan sweep", result);
        return Response.json(result);
      },
    },
  },
});
