import { describeImages } from "./vision.server";
import { extractHtml } from "@/lib/studio";
import { createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";

// All three tabs run through the user's own API server (their choice, OpenRouter models included).
const API_BASE = process.env["STUDIO_API_URL"] ?? "https://syaire-ai--schavers1.replit.app";
const OUTPUT_TYPE = { chat: "auto", website: "website", slides: "slideshow" } as const;
type StudioMode = keyof typeof OUTPUT_TYPE;

function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });
}

const textOf = (m: UIMessage) =>
  m.parts.map((p) => (p.type === "text" ? p.text : p.type === "file" && p.mediaType.startsWith("image/") ? "\n[image attached]" : "")).join("");
const imagesOf = (m: UIMessage) =>
  m.parts.flatMap((p) => (p.type === "file" && p.mediaType.startsWith("image/") ? [p.url] : [])).slice(0, 4);
const BUILD_LABEL = { website: "website or game", slides: "slideshow" } as const;
/** Greetings and tiny messages with no topic should get a reply, not a random build. */
export function isSmallTalk(text: string): boolean {
  const t = text.toLowerCase().replace(/[^a-z\s']/g, " ").trim();
  if (!t) return true;
  const words = t.split(/\s+/);
  return words.length <= 4 && /^(hi|hey|hello|yo+|sup|hiya|thanks|thank you|ok|okay|cool|good (morning|evening|night)|what's up|whats up|how are you)\b/.test(t);
}

/** Builder history keeps the talk but drops old HTML, which the server would cut mid-document. */
export function stripHtml(text: string): string {
  const ex = extractHtml(text);
  return ex.html ? `${ex.prose}\n[Built a version earlier.]`.trim() : text;
}

function latestHtml(messages: UIMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.role !== "assistant") continue;
    const { html } = extractHtml(textOf(m));
    if (html) return html;
  }
  return null;
}

/** Edits send the current document so the model changes it instead of starting over. */
export function updatePrompt(mode: "website" | "slides", request: string, html: string): string {
  const compact = html.replace(/<!--[\s\S]*?-->/g, "").replace(/\n\s*/g, "\n").replace(/[ \t]{2,}/g, " ");
  const budget = Math.max(0, 7000 - request.length);
  const doc = compact.length > budget ? compact.slice(0, budget) + "\n<!-- (rest of the current document omitted; keep its existing sections and style) -->" : compact;
  return `Update the existing ${BUILD_LABEL[mode]} below with the user's change. Keep its topic, content, design and everything not mentioned; return the full updated HTML document.\n\nUser change: ${request}\n\nCurrent document:\n${doc}`;
}

/** A builder reply whose HTML never closed was cut off; close the fence and say so. */
export function cutOffNote(all: string, mode: StudioMode): string {
  if (mode === "chat" || !/<html|<!doctype/i.test(all) || /<\/html>/i.test(all)) return "";
  const fence = (all.match(/```/g)?.length ?? 0) % 2 === 1 ? "\n```" : "";
  return `${fence}\n\n⚠️ The AI stopped before finishing this ${mode === "slides" ? "deck" : "page"} — it was too big for one reply. Say "continue" or ask for a smaller version.`;
}

function localReply(messages: UIMessage[], mode: "website" | "slides"): Response {
  const text = mode === "slides"
    ? "Hey! What should the slideshow be about, and who's it for?"
    : "Hey! What would you like me to build — a site, an app, or a game? Tell me the topic.";
  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: ({ writer }) => {
      writer.write({ type: "text-start", id: "t" });
      writer.write({ type: "text-delta", id: "t", delta: text });
      writer.write({ type: "text-end", id: "t" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export async function handleChat(request: Request): Promise<Response> {
  let body: { messages?: unknown; mode?: unknown };
  try { body = await request.json(); } catch { return jsonError(400, "Invalid request."); }
  const mode: StudioMode = body.mode === "website" || body.mode === "slides" ? body.mode : "chat";
  if (!Array.isArray(body.messages) || body.messages.length === 0) return jsonError(400, "No messages sent.");
  const messages = body.messages as UIMessage[];
  const last = messages[messages.length - 1];
  const userText = last ? last.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim() : "";
  const images = last ? imagesOf(last) : [];
  if (!userText && images.length === 0) return jsonError(400, "No messages sent.");
  let imageNote = "";
  if (images.length) {
    try { imageNote = await describeImages(images, userText); }
    catch (e) { return jsonError(502, e instanceof Error ? e.message : "Couldn't read the image."); }
  }
  const withImages = imageNote
    ? `${userText || "Help me with this image."}\n\n[The user attached images. Their contents, described for you:]\n${imageNote}\n\nDo not just describe the images back. Do what the user asked with them: answer the questions, solve the problems, give the help they want, step by step.`
    : userText;
  const chatty = mode !== "chat" && !images.length && isSmallTalk(userText);
  if (mode !== "chat" && chatty) return localReply(messages, mode);
  const current = mode === "chat" ? null : latestHtml(messages);
  const outputType = OUTPUT_TYPE[mode];
  const prompt = (mode === "chat" ? withImages
    : current ? updatePrompt(mode, withImages, current)
    : `Build a ${BUILD_LABEL[mode]} strictly about the user's request below. Every slide, heading and sentence must be about that topic only; never add generic filler about web design, slideshows or responsive layouts. If earlier messages set the topic, keep it.\n\nUser request: ${withImages}`).slice(0, 8000);
  const history = messages.slice(0, -1).slice(-12).map((m) => ({ role: m.role, content: stripHtml(textOf(m)) }))
    .filter((m) => (m.role === "user" || m.role === "assistant") && m.content);

  const upstream = await fetch(`${API_BASE.replace(/\/$/, "")}/api/agent/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ prompt, outputType, history, humanMode: mode === "chat" }),
    signal: request.signal,
  }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) return jsonError(502, "Your AI server didn't respond. Please try again.");
  const reader = upstream.body.getReader();

  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: async ({ writer }) => {
      const dec = new TextDecoder();
      let buf = "", head = "", decided = mode === "chat", wrapped = false, textOpen = false, statusOpen = false;
      let all = "", lastActivity = Date.now();
      const started = Date.now();
      const text = (t: string) => {
        if (!textOpen) { writer.write({ type: "text-start", id: "t" }); textOpen = true; }
        if (t) { all += t; writer.write({ type: "text-delta", id: "t", delta: t }); }
      };
      // Big builds can stay silent for minutes upstream; keep the browser connection alive
      // and show progress so it isn't dropped as idle.
      const keepAlive = setInterval(() => {
        try {
          writer.write({ type: "data-ping", data: { t: Date.now() }, transient: true });
          if (!textOpen && Date.now() - lastActivity > 9000) {
            if (!statusOpen) { writer.write({ type: "reasoning-start", id: "r" }); statusOpen = true; }
            writer.write({ type: "reasoning-delta", id: "r", delta: `Still working… ${Math.round((Date.now() - started) / 1000)}s\n` });
            lastActivity = Date.now();
          }
        } catch { /* stream closed */ }
      }, 10000);
      try {
      // Builder replies may arrive as bare HTML; fence it so the preview can find it.
      const token = (t: string) => {
        if (decided) return text(t);
        head += t;
        const s = head.trimStart();
        if (s.length < 15) return;
        decided = true;
        if (/^(<!doctype|<html)/i.test(s)) { wrapped = true; text("```html\n" + s); } else text(head);
      };
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        lastActivity = Date.now();
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const line = chunk.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          let ev: { type?: string; message?: string; content?: string };
          try { ev = JSON.parse(line.slice(5)); } catch { continue; }
          if (ev.type === "status" && ev.message && !textOpen) {
            if (!statusOpen) { writer.write({ type: "reasoning-start", id: "r" }); statusOpen = true; }
            writer.write({ type: "reasoning-delta", id: "r", delta: ev.message + "\n" });
          } else if (ev.type === "token" && ev.content) {
            if (statusOpen) { writer.write({ type: "reasoning-end", id: "r" }); statusOpen = false; }
            token(ev.content);
          } else if (ev.type === "error") {
            throw new Error(ev.message || "Something went wrong. Please try again.");
          }
        }
      }
      if (statusOpen) writer.write({ type: "reasoning-end", id: "r" });
      if (!decided) text(head);
      if (wrapped) text("\n```");
      const cut = cutOffNote(all, mode);
      if (cut) text(cut);
      } finally { clearInterval(keepAlive); }
      if (textOpen) writer.write({ type: "text-end", id: "t" });
    },
    onError: (e) => (e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });
  return createUIMessageStreamResponse({ stream });
}
