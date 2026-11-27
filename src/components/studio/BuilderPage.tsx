import type { UIMessage } from "ai";
import { useCallback, useMemo, useState } from "react";
import { buildVersions, extractHtml, messageText } from "@/lib/studio";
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

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <StudioChat mode={props.kind} title={props.title} intro={props.intro} suggestions={props.suggestions} placeholder={props.placeholder}
        onMessages={onMessages} activeVersionId={active?.messageId ?? null} onSelectVersion={setPicked}
        className="h-[60vh] lg:h-auto lg:w-[440px] lg:shrink-0" />
      <PreviewPane version={active} kind={props.kind} building={building} />
    </div>
  );
}
