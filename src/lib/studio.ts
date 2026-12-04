import type { UIMessage } from "ai";

export type HtmlExtract = { prose: string; html: string | null; writing: boolean };

/** Splits an assistant reply into its talk and the built HTML document. */
export function extractHtml(text: string): HtmlExtract {
  const open = text.search(/```html\s*\n?/i);
  if (open === -1) {
    const raw = text.search(/<!doctype html/i);
    if (raw !== -1 && /<\/html>/i.test(text)) {
      const end = text.search(/<\/html>/i) + 7;
      return { prose: (text.slice(0, raw) + text.slice(end)).trim(), html: text.slice(raw, end), writing: false };
    }
    return { prose: text, html: null, writing: false };
  }
  const afterOpen = text.slice(open).replace(/^```html\s*\n?/i, "");
  const close = afterOpen.indexOf("```");
  if (close === -1) return { prose: text.slice(0, open).trim(), html: null, writing: true };
  const html = afterOpen.slice(0, close).trim();
  const rest = afterOpen.slice(close + 3);
  return { prose: (text.slice(0, open) + "\n\n" + rest).trim(), html: html || null, writing: false };
}

export function messageText(m: UIMessage): string {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

export type BuildVersion = { messageId: string; html: string; number: number };

export function buildVersions(messages: UIMessage[]): BuildVersion[] {
  const out: BuildVersion[] = [];
  for (const m of messages) {
    if (m.role !== "assistant") continue;
    const { html } = extractHtml(messageText(m));
    if (html) out.push({ messageId: m.id, html, number: out.length + 1 });
  }
  return out;
}

/** Turns low-level connection errors into something a person can act on. */
export function friendlyError(message: string | undefined | null): string {
  const m = (message ?? "").trim();
  if (/network connection lost|network error|failed to fetch|load failed|terminated|econnreset|socket hang up|stream.*(closed|ended)/i.test(m)) {
    return "The connection dropped while this was being built. Big requests can take a few minutes. Try again, or build the core version first and add features with follow-up updates.";
  }
  return m || "Something went wrong. Please try again.";
}
