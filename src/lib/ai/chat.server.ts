import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId, withLovableAiGatewayRunIdHeader } from "./run-id.server";
import { systemPromptFor, type StudioMode } from "./prompts.server";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";
const MODES: StudioMode[] = ["chat", "website", "slides"];

function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });
}

/** Keep only the newest built HTML in history so long build sessions stay small. */
function trimOldHtml(messages: UIMessage[]): UIMessage[] {
  let seenLatest = false;
  return [...messages].reverse().map((m) => {
    if (m.role !== "assistant") return m;
    const parts = m.parts.map((p) => {
      if (p.type !== "text" || !/```html/i.test(p.text)) return p;
      if (!seenLatest) { seenLatest = true; return p; }
      return { ...p, text: p.text.replace(/```html[\s\S]*?(```|$)/gi, "[earlier version omitted]") };
    });
    return { ...m, parts };
  }).reverse();
}

export async function handleChat(request: Request): Promise<Response> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return jsonError(500, "AI is not configured for this app.");

  let body: { messages?: unknown; mode?: unknown; depth?: unknown };
  try { body = await request.json(); } catch { return jsonError(400, "Invalid request."); }
  const mode = MODES.includes(body.mode as StudioMode) ? (body.mode as StudioMode) : "chat";
  if (!Array.isArray(body.messages) || body.messages.length === 0) return jsonError(400, "No messages sent.");
  const messages = (body.messages as UIMessage[]).slice(-30);
  const deep = body.depth === "deep" || mode !== "chat";

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = streamText({
    model: provider.responses(MODEL),
    instructions: systemPromptFor(mode),
    messages: await convertToModelMessages(trimOldHtml(messages)),
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: deep ? "medium" : "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return withLovableAiGatewayRunIdHeader(
    result.toUIMessageStreamResponse({
      originalMessages: messages,
      sendReasoning: true,
      onError: (err) => {
        const e = err as { statusCode?: number; message?: string };
        console.error("AI stream error", e?.statusCode, e?.message);
        if (e?.statusCode === 402) return "AI credits have run out for this workspace. Add credits to keep going.";
        if (e?.statusCode === 429) return "Too many requests right now. Wait a moment and try again.";
        if (e?.statusCode === 403) return "AI access is blocked for this workspace right now.";
        return "Something went wrong while generating. Please try again.";
      },
    }),
    runIdFetch,
  );
}
