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
export function errorProbeScript(run: string): string {
  return `(function(){var run=${JSON.stringify(run).replace(/</g, "\\u003c")},context="",seen=new Set();
var describe=function(el){return el&&el.tagName?el.tagName.toLowerCase()+(el.id?"#"+el.id:"")+(el.getAttribute("aria-label")?" ("+el.getAttribute("aria-label")+")":""):""};
var send=function(m){m=String(m).slice(0,700);if(!m||seen.has(m)||seen.size>=30)return;seen.add(m);try{parent.postMessage({vibedeckError:m+(context?" | After: "+context:""),vibedeckRun:run},"*")}catch(e){}};
document.addEventListener("click",function(e){context="click "+describe(e.target.closest&&e.target.closest("button,a,input,[role=button]")||e.target)},true);
document.addEventListener("keydown",function(e){context="key "+e.key},true);
window.addEventListener("error",function(e){if(e.target&&e.target!==window){var el=e.target;send("Resource failed: "+describe(el)+" "+(el.getAttribute("src")||el.getAttribute("href")||""));return}send((e.message||"Script error")+(e.lineno?" (line "+e.lineno+(e.colno?", column "+e.colno:"")+")":""))},true);
window.addEventListener("unhandledrejection",function(e){send("Unhandled promise: "+(e.reason&&e.reason.message||e.reason))});
var ce=console.error;console.error=function(){send(Array.prototype.map.call(arguments,function(x){try{return typeof x==="object"?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" "));return ce.apply(console,arguments)};
var scan=function(){document.querySelectorAll("img[src]").forEach(function(el){if(el.complete&&el.naturalWidth===0)send("Resource failed: "+describe(el)+" "+el.getAttribute("src"))});document.querySelectorAll("a[href^='#']").forEach(function(el){var id=el.getAttribute("href").slice(1);if(id&&!document.getElementById(id)&&!document.getElementsByName(id).length)send("Missing link target: #"+id)})};
window.addEventListener("load",scan);window.addEventListener("message",function(e){if(e.source===parent&&e.data&&e.data.vibedeckCheck===run)scan()});})();`;
}

export function withErrorProbe(html: string, run = "preview"): string {
  const PROBE = `<script>${errorProbeScript(run)}<\/script>`;
  const m = html.match(/<head[^>]*>/i);
  if (m && m.index !== undefined) return html.slice(0, m.index + m[0].length) + PROBE + html.slice(m.index + m[0].length);
  return PROBE + html;
}

export function fixPrompt(errors: string[]): string {
  return `Fix the current version using these observed browser diagnostics:\n${errors.map((e) => "- " + e).join("\n")}\nTrace the cause and interaction named in each diagnostic; fix all occurrences, not just the first. Preserve the topic, design and unrelated behavior. Review initialization, every control, async failures, asset references and missing link targets. For games trace start, scoring, collision, pause/resume, end state, restart resetting score/timers/entities, keyboard and touch. Return the full corrected HTML. These diagnostics are not complete gameplay tests: do not claim you ran a browser or verified behavior you only inspected in source.`;
}
