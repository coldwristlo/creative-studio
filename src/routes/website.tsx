import { createFileRoute } from "@tanstack/react-router";
import { BuilderPage } from "@/components/studio/BuilderPage";

export const Route = createFileRoute("/website")({
  component: WebsitePage,
  head: () => ({
    meta: [
      { title: "Website builder — VibeDeck" },
      { name: "description", content: "Describe a site, web app or game and VibeDeck builds it live, ready to download." },
      { property: "og:title", content: "Website builder — VibeDeck" },
      { property: "og:description", content: "Describe a site, web app or game and watch it get built beside you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function WebsitePage() {
  return (
    <BuilderPage
      kind="website"
      title="Build anything that runs in a browser"
      intro="Landing pages, portfolios, stores, dashboards, little tools, full games. Describe it, watch it appear, then tweak it."
      suggestions={[
        "A bakery landing page with a menu and an order form",
        "A snake game with score, pause and restart",
        "A portfolio for a photographer with a lightbox gallery",
        "A habit tracker that saves my streaks",
      ]}
      placeholder="Describe the site, app or game you want…"
    />
  );
}
