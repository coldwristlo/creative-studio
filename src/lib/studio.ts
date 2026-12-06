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

/** Script put first in a preview so the page's own errors are reported to the app. */
const PROBE = `<script>(function(){var send=function(m){try{parent.postMessage({vibedeckError:String(m).slice(0,400)},"*")}catch(e){}};
window.addEventListener("error",function(e){send(e.message+(e.lineno?" (line "+e.lineno+")":""))},true);
window.addEventListener("unhandledrejection",function(e){send("Unhandled promise: "+(e.reason&&e.reason.message||e.reason))});
var ce=console.error;console.error=function(){send(Array.prototype.map.call(arguments,String).join(" "));return ce.apply(console,arguments)};})();<\/script>`;

export function withErrorProbe(html: string): string {
  const m = html.match(/<head[^>]*>/i);
  if (m && m.index !== undefined) return html.slice(0, m.index + m[0].length) + PROBE + html.slice(m.index + m[0].length);
  return PROBE + html;
}

export function fixPrompt(errors: string[]): string {
  return `The current version has bugs. The browser reported these errors when it ran:\n${errors.map((e) => "- " + e).join("\n")}\nFix the cause of every error, then re-check the whole page (every control, game loop, restart, keyboard and touch input) so nothing else is broken. Keep everything else the same.`;
}
