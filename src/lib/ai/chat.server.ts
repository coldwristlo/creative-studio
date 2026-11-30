import { describeImages } from "./vision.server";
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
  const withImages = imageNote ? `${userText}\n\n[Attached images, described]\n${imageNote}` : userText;
  const chatty = mode !== "chat" && !images.length && isSmallTalk(userText);
  const outputType = chatty ? "auto" : OUTPUT_TYPE[mode];
  const prompt = (mode === "chat" ? withImages
    : chatty ? `Someone just said "${userText}" to you. Reply in one or two friendly sentences, then ask what topic they want you to cover. Plain text only.`
    : `Build a ${BUILD_LABEL[mode]} strictly about the user's request below. Every slide, heading and sentence must be about that topic only; never add generic filler about web design, slideshows or responsive layouts. If earlier messages set the topic, keep it.\n\nUser request: ${withImages}`).slice(0, 8000);
  const history = messages.slice(0, -1).slice(-12).map((m) => ({ role: m.role, content: textOf(m) }))
    .filter((m) => (m.role === "user" || m.role === "assistant") && m.content);

  const upstream = await fetch(`${API_BASE.replace(/\/$/, "")}/api/agent/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ prompt, outputType, history, humanMode: mode === "chat" || chatty }),
    signal: request.signal,
  }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) return jsonError(502, "Your AI server didn't respond. Please try again.");
  const reader = upstream.body.getReader();

  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: async ({ writer }) => {
      const dec = new TextDecoder();
      let buf = "", head = "", decided = mode === "chat" || chatty, wrapped = false, textOpen = false, statusOpen = false;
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
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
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
      if (textOpen) writer.write({ type: "text-end", id: "t" });
    },
    onError: (e) => (e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });
  return createUIMessageStreamResponse({ stream });
}
