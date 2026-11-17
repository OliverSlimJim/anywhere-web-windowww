import { createFileRoute } from "@tanstack/react-router";

// Public on purpose: the browser window loads pages through here. The handler
// itself rejects requests that don't come from this site's own pages and
// rate-limits each visitor.
const run = async ({ request }: { request: Request }) => {
  const { handleProxy } = await import("@/lib/proxy.server");
  return handleProxy(request);
};

export const Route = createFileRoute("/api/public/view/$")({
  server: {
    handlers: {
      GET: run,
      POST: run,
      PUT: run,
      PATCH: run,
      DELETE: run,
      HEAD: run,
      OPTIONS: run,
    },
  },
});
