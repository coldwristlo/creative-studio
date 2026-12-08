export type BuildDestination = "website" | "slides";

const HANDOFF_KEY = "vibedeck:build-handoff";

/** Only explicit creation requests leave Chat; questions about building stay in Chat. */
export function buildDestination(text: string): BuildDestination | null {
  const t = text.trim().toLowerCase();
  if (!t || /^(what|why|how|where|when|which|who|explain|tell me about|can you explain|could you explain)\b/.test(t)) return null;
  const action = /\b(make|build|create|design|develop|code|generate|put together|i want|i need|give me)\b/.test(t);
  if (!action) return null;

  // Use the first named deliverable, so "a website with a slideshow" still opens Websites.
  const deliverable = /\b(slide\s*show|slide\s+deck|presentation|deck|website|web\s*site|web\s*app|site|game|landing\s+page|portfolio|dashboard)\b/.exec(t);
  if (!deliverable) return null;
  return /^(slide\s*show|slide\s+deck|presentation|deck)$/.test(deliverable[1] ?? "") ? "slides" : "website";
}

export function queueBuildHandoff(destination: BuildDestination, text: string): void {
  sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ destination, text }));
}

/** Consume once so refreshes and Strict Mode cannot accidentally send the request twice. */
export function consumeBuildHandoff(destination: BuildDestination): string | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const handoff = JSON.parse(raw) as { destination?: unknown; text?: unknown };
    if (handoff.destination !== destination || typeof handoff.text !== "string" || !handoff.text.trim()) return null;
    sessionStorage.removeItem(HANDOFF_KEY);
    return handoff.text;
  } catch {
    sessionStorage.removeItem(HANDOFF_KEY);
    return null;
  }
}
