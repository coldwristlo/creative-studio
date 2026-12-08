import type { UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildVersions, extractHtml, fixPrompt, messageText } from "@/lib/studio";
import { consumeBuildHandoff } from "@/lib/build-handoff";
import { StudioChat } from "./StudioChat";
import { PreviewPane } from "./PreviewPane";

export function BuilderPage(props: { kind: "website" | "slides"; title: string; intro: string; suggestions: string[]; placeholder: string }) {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const onMessages = useCallback((m: UIMessage[]) => setMessages(m), []);
  const versions = useMemo(() => buildVersions(messages), [messages]);
  const latest = versions[versions.length - 1] ?? null;
  const active = versions.find((v) => v.messageId === picked) ?? latest;
  const last = messages[messages.length - 1];
  const building = !!last && last.role === "assistant" && extractHtml(messageText(last)).writing;
  const [outbox, setOutbox] = useState<{ id: number; text: string } | null>(null);
  const autoFixes = useRef(0);
  const checked = useRef(new Set<string>());
  const latestId = latest?.messageId;
  const fix = useCallback((errors: string[]) => setOutbox({ id: Date.now(), text: fixPrompt(errors) }), []);

  // A build requested in Chat arrives here as a one-time message and starts in the correct tab.
  useEffect(() => {
    const text = consumeBuildHandoff(props.kind);
    if (text) setOutbox({ id: Date.now(), text });
  }, [props.kind]);
  // A fresh build that throws errors gets sent back to be fixed automatically, at most twice in a row.
  const onErrors = useCallback((id: string, errors: string[]) => {
    const reportKey = `${id}:${errors.join("\n")}`;
    if (!errors.length || checked.current.has(reportKey) || id !== latestId) return;
    checked.current.add(reportKey);
    if (autoFixes.current >= 2) return;
    autoFixes.current += 1;
    fix(errors);
  }, [latestId, fix]);

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <StudioChat mode={props.kind} title={props.title} intro={props.intro} suggestions={props.suggestions} placeholder={props.placeholder}
        onMessages={onMessages} activeVersionId={active?.messageId ?? null} onSelectVersion={setPicked} outbox={outbox}
        className="h-[60vh] lg:h-auto lg:w-[440px] lg:shrink-0" />
      <PreviewPane version={active} kind={props.kind} building={building} onErrors={onErrors} onFix={fix} />
    </div>
  );
}
