import { describeImages } from "./vision.server";
import { withWorkflow } from "./workflow";
import { extractHtml, friendlyError } from "@/lib/studio";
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
// Must not exceed the API server's PROMPT_MAX_CHARS (60,000 after the server update; the old
// server cut at 8,000, in which case big pages are shortened there as before).
const PROMPT_LIMIT = 60_000;
/** The browser gets a heartbeat this often so the connection never looks idle during a long build. */
const KEEPALIVE_MS = 8_000;
/** The API server pings every 10s; silence for this long means it is gone. */
const UPSTREAM_STALL_MS = 90_000;
/**
 * The AI server stops a request before the hosting limit (about 5 minutes) and hands the half-built
 * page back; this app then sends a follow-up request to carry on. This is how many parts one build may use.
 */
const MAX_BUILD_PARTS = 8;
const BUILD_LABEL = { website: "website or game", slides: "slideshow" } as const;
/** Greetings and tiny messages with no topic should get a reply, not a random build. */
export function isSmallTalk(text: string): boolean {
  const t = text.toLowerCase().replace(/[^a-z\s']/g, " ").trim();
  if (!t) return true;
  const words = t.split(/\s+/);
  return words.length <= 4 && /^(hi|hey|hello|yo+|sup|hiya|thanks|thank you|ok|okay|cool|good (morning|evening|night)|what's up|whats up|how are you)\b/.test(t);
}

const EDIT_VERB = /\b(make|build|create|add|change|update|edit|remove|delete|replace|fix|turn|put|set|move|redesign|rewrite|generate|design|insert|swap|resize|use|give it|include|continue)\b/;
/** In a builder tab, a question or chat that asks for no change should get an answer, not a new build. */
export function isTalk(text: string): boolean {
  const t = text.toLowerCase().trim();
  if (!t) return false;
  const question = t.endsWith("?") || /^(what|why|how|who|when|where|which|is|are|does|do|did|can you explain|could you explain|explain|tell me|should|would|will|was|were)\b/.test(t);
  const polite = /^(can|could|would|will) you (please )?(make|build|create|add|change|update|edit|remove|fix|turn|put|set|move|redesign|rewrite|generate|design|insert|swap|use|include)\b/.test(t);
  if (polite) return false;
  if (question) return !/^(make|build|create|add|change|update|edit|remove|fix|turn|put|set|move)\b/.test(t);
  return !EDIT_VERB.test(t) && t.split(/\s+/).length <= 12 && /^(thanks|thank you|nice|cool|awesome|great|wow|lol|ok|okay|i (like|love|think|feel)|that's|thats|this is|it's|its)\b/.test(t);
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
  const budget = Math.max(0, PROMPT_LIMIT - 6_000 - request.length);
  const doc = compact.length > budget ? compact.slice(0, budget) + "\n<!-- (rest of the current document omitted; keep its existing sections and style) -->" : compact;
  return `Update the existing ${BUILD_LABEL[mode]} below with the user's change. Keep its topic, content, design and everything not mentioned; return the full updated HTML document.\n\nUser change: ${request}\n\nCurrent document:\n${doc}`;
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
  const talk = mode !== "chat" && isTalk(userText);
  const asChat = mode === "chat" || talk;
  const current = mode === "chat" ? null : latestHtml(messages);
  const outputType = talk ? "auto" : OUTPUT_TYPE[mode];
  const basePrompt = (mode === "chat" ? withImages
    : talk ? `Reply conversationally in plain text. Do not write any HTML or produce a new page; just answer the user's message.${current ? `\n\nFor context, this is the page made earlier in this conversation:\n${current.slice(0, 6_000)}` : ""}\n\nUser message: ${withImages}`
    : current ? updatePrompt(mode, withImages, current)
    : `Build a ${BUILD_LABEL[mode]} strictly about the user's request below. Every slide, heading and sentence must be about that topic only; never add generic filler about web design, slideshows or responsive layouts. If earlier messages set the topic, keep it.\n\nUser request: ${withImages}`).slice(0, PROMPT_LIMIT);
  const history = messages.slice(0, -1).slice(-12).map((m) => ({ role: m.role, content: stripHtml(textOf(m)) }))
    .filter((m) => (m.role === "user" || m.role === "assistant") && m.content);
  const prompt = withWorkflow(mode, !asChat, basePrompt).slice(0, PROMPT_LIMIT);

  const openUpstream = async (resume?: { partial: string; plan: string }) => {
    const payload = JSON.stringify({
      prompt, outputType, history, humanMode: asChat,
      ...(resume ? { resumeFrom: resume.partial, plan: resume.plan } : {}),
    });
    // Retry only a new request before its SSE stream opens; continuation requests are never replayed.
    const attempts = resume ? 1 : 2;
    for (let attempt = 0; attempt < attempts; attempt++) {
      let response: Response | null = null;
      try {
        response = await fetch(`${API_BASE.replace(/\/$/, "")}/api/agent/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: payload,
          signal: request.signal,
        });
      } catch { /* a dropped initial connection gets one retry below */ }
      const transient = !response || [502, 503, 504].includes(response.status);
      if (!transient || attempt === attempts - 1 || request.signal.aborted) return response;
      if (response?.body) await response.body.cancel().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
    return null;
  };
  const upstream = await openUpstream();
  if (!upstream || !upstream.ok || !upstream.body) return jsonError(502, "Your AI server didn't respond. Please try again.");
  let reader = upstream.body.getReader();

  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: async ({ writer }) => {
      const dec = new TextDecoder();
      let buf = "", head = "", decided = asChat, wrapped = false, textOpen = false, statusOpen = false;
      const text = (t: string) => {
        if (!textOpen) { writer.write({ type: "text-start", id: "t" }); textOpen = true; }
        if (t) writer.write({ type: "text-delta", id: "t", delta: t });
      };
      // Builder replies may arrive as bare HTML; fence it so the preview can find it.
      const token = (t: string) => {
        if (decided) return text(t);
        head += t;
        const s = head.trimStart();
        if (s.length < 15) return;
        decided = true;
        if (/^(<!doctype|<html)/i.test(s)) { wrapped = true; text("```html\n" + s); } else text(head);
      };
      let lastUpstream = Date.now(), sawDone = false, stalled = false, nextMilestone = 4000;
      const note = (line: string) => {
        if (textOpen) return;
        if (!statusOpen) { writer.write({ type: "reasoning-start", id: "r" }); statusOpen = true; }
        writer.write({ type: "reasoning-delta", id: "r", delta: line + "\n" });
      };
      // Writing something to the browser every few seconds is what keeps the connection from
      // being dropped as idle while the AI server is busy building. Transient parts are never
      // saved to the chat history.
      const keepalive = setInterval(() => {
        try { writer.write({ type: "data-keepalive", data: { t: Date.now() }, transient: true }); } catch { /* stream already closed */ }
        if (Date.now() - lastUpstream > UPSTREAM_STALL_MS) { stalled = true; reader.cancel().catch(() => {}); }
      }, KEEPALIVE_MS);
      try {
        let part = 1;
        for (;;) {
          let handOff: { partial: string; plan: string } | null = null;
          sawDone = false;
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            lastUpstream = Date.now();
            buf += dec.decode(value, { stream: true });
            let i;
            while ((i = buf.indexOf("\n\n")) >= 0) {
              const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
              const line = chunk.split("\n").find((l) => l.startsWith("data:"));
              if (!line) continue;
              let ev: { type?: string; message?: string; content?: string; chars?: number; plan?: string };
              try { ev = JSON.parse(line.slice(5)); } catch { continue; }
              if (ev.type === "status" && ev.message && !textOpen) {
                note(ev.message);
              } else if (ev.type === "progress" && typeof ev.chars === "number" && !textOpen) {
                // Show build progress, but only every few thousand characters so the log stays short.
                if (ev.chars >= nextMilestone) {
                  nextMilestone = ev.chars + 4000;
                  note(`Still building… about ${Math.round(ev.chars / 1000)}k characters written`);
                }
              } else if (ev.type === "partial" && typeof ev.content === "string") {
                // The server ran out of time for this request and handed the half-built page back.
                handOff = { partial: ev.content, plan: typeof ev.plan === "string" ? ev.plan : "" };
              } else if (ev.type === "token" && ev.content) {
                if (statusOpen) { writer.write({ type: "reasoning-end", id: "r" }); statusOpen = false; }
                token(ev.content);
              } else if (ev.type === "done") {
                sawDone = true;
              } else if (ev.type === "error") {
                throw new Error(ev.message || "Something went wrong. Please try again.");
              }
            }
          }
          if (stalled) throw new Error("Your AI server stopped responding. Please try again.");
          if (!handOff) break;
          part += 1;
          if (part > MAX_BUILD_PARTS) throw new Error("This build is too big to finish, even in several parts. Try building the core version first, then add features with follow-up updates.");
          note(`Big build — carrying on in part ${part}…`);
          const next = await openUpstream(handOff);
          if (!next || !next.ok || !next.body) throw new Error("Your AI server didn't respond while carrying on the build. Please try again.");
          reader = next.body.getReader();
          buf = "";
          lastUpstream = Date.now();
        }
      } finally {
        clearInterval(keepalive);
      }
      // The server always ends with a "done" event. Without one the answer was cut off, so say so
      // instead of showing half a page as if it were finished.
      if (!sawDone) throw new Error("Your AI server stopped before it finished. Please try again.");
      if (statusOpen) writer.write({ type: "reasoning-end", id: "r" });
      if (!decided) text(head);
      if (wrapped) text("\n```");
      if (textOpen) writer.write({ type: "text-end", id: "t" });
    },
    onError: (e) => friendlyError(e instanceof Error ? e.message : ""),
  });
  return createUIMessageStreamResponse({ stream });
}
