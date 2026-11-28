import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, MessagesSquare, MonitorPlay, Presentation, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "VibeDeck — AI studio for websites, decks and answers" },
      {
        name: "description",
        content:
          "VibeDeck is one studio with three doors: a chat for quick and hard tasks, a website and game builder, and a slideshow builder. Describe it, watch it get made.",
      },
      { property: "og:title", content: "VibeDeck — AI studio for websites, decks and answers" },
      {
        property: "og:description",
        content: "Chat, build websites and games, or make a deck you can actually present — all in one studio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const DOORS = [
  {
    to: "/chat" as const,
    icon: MessagesSquare,
    label: "General chat",
    kicker: "quick or think hard",
    copy: "Ask a question, dump a messy task, or hand over something with moving parts. Simple things get a short answer; hard things get a plan, then the work.",
  },
  {
    to: "/website" as const,
    icon: MonitorPlay,
    label: "Website builder",
    kicker: "sites, apps, games",
    copy: "Landing pages, portfolios, stores, dashboards, playable games. It builds beside you, live in the preview, and you can download the file.",
  },
  {
    to: "/slides" as const,
    icon: Presentation,
    label: "Slideshow builder",
    kicker: "decks that present",
    copy: "Pick the arc, write the slides, then present: arrows, swipe, speaker notes, fullscreen, and a print-ready version.",
  },
];

function Index() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-5 py-10 sm:py-14">
        <div className="space-y-4">
          <p className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
            <Sparkles className="size-3 text-accent-2" />
            one studio, three doors
          </p>
          <h1 className="max-w-2xl font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl">
            Say what you want. Watch it get made.
          </h1>
          <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
            VibeDeck is an AI studio with a chat for everyday tasks, a builder for websites and games, and a
            slideshow maker. Every tab keeps its own conversation, so you can come back to it.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {DOORS.map((door) => (
            <Link
              key={door.to}
              to={door.to}
              className="group relative flex flex-col gap-3 rounded-2xl border bg-card p-5 transition-colors hover:border-primary/60"
            >
              <span className="flex items-center justify-between">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
                  <door.icon className="size-5" />
                </span>
                <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </span>
              <span className="font-mono text-[11px] tracking-wider text-accent-2 uppercase">{door.kicker}</span>
              <span className="font-display text-xl font-bold">{door.label}</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{door.copy}</span>
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed px-5 py-4">
          <p className="max-w-xl text-sm text-muted-foreground">
            Running your own backend? The fixed API server is in this app — model limits, chat streaming,
            image rate limits and video downloads all patched.
          </p>
          <a
            href="/downloads/api-server-fixed-v3.zip"
            download
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Download fixed server
          </a>
        </div>
      </div>
    </div>
  );
}
