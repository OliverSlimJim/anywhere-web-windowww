import { createFileRoute } from "@tanstack/react-router";

import { Browser } from "@/components/browser/Browser";
import { ChangelogDialog } from "@/components/ChangelogDialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Slipstream: a web browser inside a web page" },
      {
        name: "description",
        content:
          "Search and open any website, including YouTube and SoundCloud, in a browser that lives inside this page.",
      },
      { property: "og:title", content: "Slipstream: a web browser inside a web page" },
      {
        property: "og:description",
        content: "Search and open any website, including YouTube and SoundCloud, without leaving this page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="h-screen bg-background p-2 sm:p-4">
      <Browser />
      <ChangelogDialog />
    </main>
  );
}
