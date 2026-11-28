import { createFileRoute } from "@tanstack/react-router";
import { BuilderPage } from "@/components/studio/BuilderPage";

export const Route = createFileRoute("/slides")({
  component: SlidesPage,
  head: () => ({
    meta: [
      { title: "Slideshow builder — VibeDeck" },
      { name: "description", content: "Turn a topic into a presented deck: arrows, swipe, speaker notes, fullscreen and print." },
      { property: "og:title", content: "Slideshow builder — VibeDeck" },
      { property: "og:description", content: "Turn a topic into a deck that presents itself — arrows, swipe, notes, fullscreen." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function SlidesPage() {
  return (
    <BuilderPage
      kind="slides"
      title="Make a deck, not a wall of bullets"
      intro="Tell me the talk and the audience. I'll pick the arc, write the slides, and give you something you can actually present."
      suggestions={[
        "An 8-slide pitch deck for a coffee subscription startup",
        "A classroom deck explaining how vaccines work",
        "A quarterly review deck for a small design team",
        "A wedding toast deck with photos and quotes",
      ]}
      placeholder="What's the talk, and who's in the room?"
    />
  );
}
