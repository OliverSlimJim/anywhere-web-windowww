import { createFileRoute } from "@tanstack/react-router";

import { Browser } from "@/components/browser/Browser";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Deka Browser — a browser inside a page" },
      {
        name: "description",
        content:
          "Search and open any website, including YouTube and SoundCloud, in a Matrix-green browser that lives inside this page.",
      },
      { property: "og:title", content: "Deka Browser — a browser inside a page" },
      {
        property: "og:description",
        content: "Search and open any website without leaving this page. Matrix green. No direct embeds.",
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
    </main>
  );
}
