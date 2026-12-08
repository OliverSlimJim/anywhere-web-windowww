import { createFileRoute } from "@tanstack/react-router";

import { DekaOS } from "@/components/deka/DekaOS";
import { ChangelogDialog } from "@/components/ChangelogDialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DEKA OS — a tiny world in your browser" },
      {
        name: "description",
        content:
          "Explore DEKA OS, a playful web desktop with a built-in browser, notes, files, terminal, calculator, and personalization.",
      },
      { property: "og:title", content: "DEKA OS — a tiny world in your browser" },
      {
        property: "og:description",
        content: "Open apps, make it yours, and explore the web from a desktop that lives inside this page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="h-[100dvh] overflow-hidden bg-background">
      <DekaOS />
      <ChangelogDialog />
    </main>
  );
}
