import { createFileRoute } from "@tanstack/react-router";
import { StudioChat } from "@/components/studio/StudioChat";

export const Route = createFileRoute("/chat")({
  component: ChatPage,
  head: () => ({
    meta: [
      { title: "Chat — VibeDeck" },
      { name: "description", content: "Ask VibeDeck anything: quick answers for simple tasks, step-by-step thinking for hard ones." },
      { property: "og:title", content: "Chat — VibeDeck" },
      { property: "og:description", content: "Quick answers for simple tasks, step-by-step thinking for hard ones." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ChatPage() {
  return (
    <StudioChat
      mode="chat"
      title="What do you need?"
      intro="One place for everything that isn't a build. Flip to Think hard when the task has moving parts."
      suggestions={[
        "Draft a polite follow-up email to a client who hasn't replied",
        "Compare two apartment listings and recommend one",
        "Explain how a mortgage works in plain words",
        "Plan a 3-day Lisbon trip on a small budget",
      ]}
      placeholder="Ask anything — or paste a messy task and I'll sort it out"
      className="min-h-0 flex-1"
    />
  );
}
