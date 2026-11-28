import { Link } from "@tanstack/react-router";
import { Download, MessagesSquare, MonitorPlay, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

const TABS = [
  { to: "/chat" as const, label: "Chat", icon: MessagesSquare, hint: "Quick answers or deep work" },
  { to: "/website" as const, label: "Websites", icon: MonitorPlay, hint: "Sites, apps and games" },
  { to: "/slides" as const, label: "Slideshows", icon: Presentation, hint: "Decks that present themselves" },
];

export function StudioNav() {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card/60 px-3 py-2 backdrop-blur">
      <Link to="/" className="flex shrink-0 items-center gap-2 rounded-lg px-1 py-1" aria-label="VibeDeck home">
        <Logo className="size-7" />
        <span className="font-display text-lg font-extrabold tracking-tight">VibeDeck</span>
      </Link>

      <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" aria-label="Studio modes">
        {TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            title={tab.hint}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
            )}
            activeProps={{ className: "bg-secondary text-foreground" }}
          >
            <tab.icon className="size-4" />
            {tab.label}
          </Link>
        ))}
      </nav>

      <a
        href="/downloads/api-server-fixed-v3.zip"
        download
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
      >
        <Download className="size-3.5" />
        <span className="hidden sm:inline">Fixed API server</span>
        <span className="sm:hidden">Server</span>
      </a>
    </header>
  );
}
