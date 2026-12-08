import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Eye, Trash2, Zap, Brain, ImagePlus, X } from "lucide-react";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputButton, PromptInputFooter, usePromptInputAttachments, type PromptInputMessage, PromptInputSubmit, PromptInputTextarea, PromptInputTools } from "@/components/ai-elements/prompt-input";
import { WorkLog, CodeStep, partialCode } from "./WorkLog";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { extractHtml } from "@/lib/studio";
import { buildDestination, queueBuildHandoff } from "@/lib/build-handoff";
import { Logo } from "./Logo";
import { cn } from "@/lib/utils";

type Mode = "chat" | "website" | "slides";

export function StudioChat({
  mode,
  title,
  intro,
  suggestions,
  placeholder,
  onMessages,
  activeVersionId,
  onSelectVersion,
  outbox,
  className,
}: {
  mode: Mode;
  title: string;
  intro: string;
  suggestions: string[];
  placeholder: string;
  onMessages?: (m: UIMessage[]) => void;
  activeVersionId?: string | null;
  onSelectVersion?: (id: string) => void;
  outbox?: { id: number; text: string } | null;
  className?: string;
}) {
  const storageKey = `vibedeck:${mode}`;
  const [depth, setDepth] = useState<"quick" | "deep">("quick");
  const depthRef = useRef(depth);
  depthRef.current = depth;
  const [input, setInput] = useState("");
  const [hydrated, setHydrated] = useState(false);

  // The tab's stored conversation is read before the chat is created, so a
  // reload puts the history back on screen instead of starting blank.
  const initial = useMemo<UIMessage[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as UIMessage[]) : [];
    } catch {
      return [];
    }
  }, [storageKey]);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat", body: () => ({ mode, depth: depthRef.current }) }),
    [mode],
  );
  const { messages, sendMessage, regenerate, status, stop, setMessages, error } = useChat({ id: mode, transport, messages: initial });
  const navigate = useNavigate();

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    onMessages?.(messages);
    if (!hydrated || status === "streaming" || status === "submitted") return;
    try { localStorage.setItem(storageKey, JSON.stringify(messages)); } catch { /* storage full */ }
  }, [messages, hydrated, status, storageKey, onMessages]);

  const busy = status === "submitted" || status === "streaming";
  const send = (text: string, files?: PromptInputMessage["files"]) => {
    const t = text.trim();
    if ((!t && !files?.length) || busy) return;
    if (mode === "chat" && !files?.length) {
      const destination = buildDestination(t);
      if (destination) {
        queueBuildHandoff(destination, t);
        setInput("");
        void navigate({ to: destination === "slides" ? "/slides" : "/website" });
        return;
      }
    }
    void sendMessage(files?.length ? { text: t, files } : { text: t });
    setInput("");
  };

  const sentOutbox = useRef<number | null>(null);
  useEffect(() => {
    if (!outbox || busy || sentOutbox.current === outbox.id) return;
    sentOutbox.current = outbox.id;
    void sendMessage({ text: outbox.text });
  }, [outbox, busy, sendMessage]);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="mx-auto min-h-full w-full max-w-3xl gap-6 px-4 py-6">
          {!hydrated || messages.length === 0 ? (
            <ConversationEmptyState className="gap-5 py-10">
              <Logo className="size-14" />
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold">{title}</h2>
                <p className="mx-auto max-w-md text-sm text-muted-foreground">{intro}</p>
              </div>
              <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)}
                    className="rounded-xl border bg-card px-4 py-3 text-left text-sm text-card-foreground transition-colors hover:border-primary/60 hover:bg-secondary">
                    {s}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          ) : (
            messages.map((m, i) => {
              const isLast = i === messages.length - 1;
              return (
                <Message key={m.id} from={m.role}>
                  {m.role === "assistant" && m.parts.map((p, j) => p.type === "reasoning" && p.text.trim() ? (
                    <WorkLog key={j} text={p.text} streaming={isLast && status === "streaming"} />
                  ) : null)}
                  <MessageContent className={m.role === "user" ? "bg-primary! text-primary-foreground!" : "w-full py-2"}>
                    {m.parts.map((p, j) => {
                      if (p.type === "reasoning" && p.text.trim()) {
                        return null;
                      }
                      if (p.type === "file" && p.mediaType.startsWith("image/")) {
                        return <img key={j} src={p.url} alt={p.filename ?? "Attached image"} className="max-h-48 rounded-lg" />;
                      }
                      if (p.type !== "text") return null;
                      if (m.role === "user") return <p key={j} className="whitespace-pre-wrap">{p.text}</p>;
                      const ex = mode === "chat" ? { prose: p.text, html: null, writing: false } : extractHtml(p.text);
                      return (
                        <div key={j} className="space-y-3">
                          {ex.prose && <MessageResponse>{ex.prose}</MessageResponse>}
                          {(ex.writing || ex.html) && <CodeStep code={ex.html ?? partialCode(p.text)} writing={ex.writing} />}
                          {ex.html && onSelectVersion && (
                            <button type="button" onClick={() => onSelectVersion(m.id)}
                              className={cn("inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                                activeVersionId === m.id ? "border-primary bg-primary/15 text-foreground" : "hover:bg-secondary")}>
                              <Eye className="size-3.5" /> {activeVersionId === m.id ? "Showing this version" : "View this version"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </MessageContent>
                </Message>
              );
            })
          )}
          {status === "submitted" && (
            <div className="text-sm"><Shimmer>Thinking…</Shimmer></div>
          )}
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
              <p className="min-w-0 flex-1">{error.message || "Something went wrong. Please try again."}</p>
              <button type="button" onClick={() => void regenerate()} disabled={busy}
                className="shrink-0 rounded-md border border-destructive/50 px-3 py-1.5 text-xs font-semibold hover:bg-destructive/10 disabled:opacity-50">
                Try again
              </button>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="mx-auto w-full max-w-3xl px-4 pb-4">
        <PromptInput accept="image/*" multiple maxFiles={4} maxFileSize={5_000_000} onSubmit={(msg) => send(msg.text, msg.files)}>
          <AttachedImages />
          <PromptInputTextarea autoFocus value={input} onChange={(e) => setInput(e.currentTarget.value)} placeholder={placeholder} />
          <PromptInputFooter>
            <PromptInputTools>
              <AddImageButton />
              {mode === "chat" && (
                <div className="flex rounded-lg border p-0.5 text-xs" role="group" aria-label="Answer depth">
                  {(["quick", "deep"] as const).map((d) => (
                    <button key={d} type="button" onClick={() => setDepth(d)} aria-pressed={depth === d}
                      className={cn("inline-flex items-center gap-1 rounded-md px-2.5 py-1 capitalize transition-colors",
                        depth === d ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}>
                      {d === "quick" ? <Zap className="size-3" /> : <Brain className="size-3" />} {d === "quick" ? "Quick" : "Think hard"}
                    </button>
                  ))}
                </div>
              )}
              {hydrated && messages.length > 0 && !busy && (
                <button type="button" onClick={() => { setMessages([]); localStorage.removeItem(storageKey); }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
                  <Trash2 className="size-3" /> Clear
                </button>
              )}
            </PromptInputTools>
            <PromptInputSubmit status={status} onStop={stop} disabled={false} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}

function AddImageButton() {
  const a = usePromptInputAttachments();
  return (
    <PromptInputButton type="button" aria-label="Add image" onClick={() => a.openFileDialog()}>
      <ImagePlus className="size-4" />
    </PromptInputButton>
  );
}

function AttachedImages() {
  const a = usePromptInputAttachments();
  if (!a.files.length) return null;
  return (
    <div className="flex w-full flex-wrap gap-2 px-3 pt-3">
      {a.files.map((f) => (
        <div key={f.id} className="relative">
          <img src={f.url} alt={f.filename ?? "Attached image"} className="size-16 rounded-lg border object-cover" />
          <button type="button" aria-label="Remove image" onClick={() => a.remove(f.id)}
            className="absolute -right-1.5 -top-1.5 rounded-full border bg-background p-0.5">
            <X className="size-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
