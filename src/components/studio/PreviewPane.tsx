import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Maximize2, Monitor, MonitorPlay, Presentation, Smartphone, RotateCw, Bug, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { withErrorProbe, type BuildVersion } from "@/lib/studio";
import { Button } from "@/components/ui/button";

export function PreviewPane({ version, kind, building, onErrors, onFix }: {
  version: BuildVersion | null; kind: "website" | "slides"; building: boolean;
  onErrors?: (messageId: string, errors: string[]) => void; onFix?: (errors: string[]) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const id = version?.messageId;
  const run = `${id ?? "empty"}-${reloadKey}`;
  useEffect(() => {
    setErrors([]);
    if (!id) return;
    const seen: string[] = [];
    let report: ReturnType<typeof setTimeout> | undefined;
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const data = e.data as { vibedeckError?: unknown; vibedeckRun?: unknown } | null;
      if (data?.vibedeckRun !== run) return;
      const m = data.vibedeckError;
      if (typeof m !== "string" || !m.trim() || seen.includes(m) || seen.length >= 30) return;
      seen.push(m);
      setErrors([...seen]);
      clearTimeout(report);
      report = setTimeout(() => onErrors?.(id, [...seen]), 1200);
    };
    window.addEventListener("message", onMsg);
    return () => { window.removeEventListener("message", onMsg); clearTimeout(report); };
  }, [id, run, onErrors]);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const frameWrap = useRef<HTMLDivElement>(null);

  const openTab = () => {
    if (!version) return;
    const url = URL.createObjectURL(new Blob([version.html], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const download = () => {
    if (!version) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([version.html], { type: "text/html" }));
    a.download = `${kind === "slides" ? "slideshow" : "website"}-v${version.number}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const fullscreen = () => { void frameWrap.current?.requestFullscreen?.(); };

  const btn = "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40";

  return (
    <section className="flex min-h-0 flex-1 flex-col border-l bg-panel" aria-label="Preview">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="min-w-0 text-sm">
          <span className="font-medium">{kind === "slides" ? "Deck preview" : "Live preview"}</span>
          {version && <span className="ml-2 text-muted-foreground">Version {version.number}</span>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon" className={btn} disabled={!version} onClick={() => frame.current?.contentWindow?.postMessage({ vibedeckCheck: run }, "*")} aria-label="Check preview again" title="Check preview again"><Bug className="size-4" /></Button>
          {kind === "website" && (
            <>
              <button className={cn(btn, device === "desktop" && "text-foreground bg-secondary")} onClick={() => setDevice("desktop")} aria-label="Desktop view"><Monitor className="size-4" /></button>
              <button className={cn(btn, device === "mobile" && "text-foreground bg-secondary")} onClick={() => setDevice("mobile")} aria-label="Phone view"><Smartphone className="size-4" /></button>
            </>
          )}
          <button className={btn} disabled={!version} onClick={() => setReloadKey((k) => k + 1)} aria-label="Reload preview"><RotateCw className="size-4" /></button>
          <button className={btn} disabled={!version} onClick={fullscreen} aria-label={kind === "slides" ? "Present" : "Full screen"}><Maximize2 className="size-4" /></button>
          <button className={btn} disabled={!version} onClick={openTab} aria-label="Open in new tab"><ExternalLink className="size-4" /></button>
          <button className={btn} disabled={!version} onClick={download} aria-label="Download HTML"><Download className="size-4" /></button>
        </div>
      </div>
      {version && errors.length > 0 && (
        <div role="alert" className="flex items-start gap-3 border-b border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          <Bug className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Bug checker found {errors.length} error{errors.length === 1 ? "" : "s"} in this version</p>
            <details className="mt-1 text-xs text-muted-foreground"><summary className="cursor-pointer">View issues</summary><ul className="mt-2 space-y-2">{errors.map((error) => <li className="break-words" key={error}>{error}</li>)}</ul></details>
          </div>
          {onFix && (
            <Button variant="outline" size="sm" type="button" disabled={building} onClick={() => onFix(errors)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-secondary disabled:opacity-40">
              <Wrench className="size-3.5" /> Fix bugs
            </Button>
          )}
        </div>
      )}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
        {version ? (
          <div ref={frameWrap}
            className={cn("overflow-hidden rounded-xl border bg-white shadow-2xl transition-all",
              kind === "slides" ? "aspect-video w-full max-w-5xl" : device === "mobile" ? "h-full max-h-[780px] w-[390px]" : "h-full w-full")}>
            {/* No allow-same-origin: generated code can't touch this app's storage or session. */}
            <iframe ref={frame} key={run} title="Generated preview" srcDoc={withErrorProbe(version.html, run)}
              sandbox="allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock" allow="fullscreen"
              className="size-full" />
          </div>
        ) : (
          <div className="flex max-w-sm flex-col items-center gap-3 text-center">
            <span className="inline-flex size-11 items-center justify-center rounded-xl border bg-secondary text-accent-2">
              {kind === "slides" ? <Presentation className="size-5" /> : <MonitorPlay className="size-5" />}
            </span>
            <p className="text-sm leading-relaxed text-foreground/80">
              {building ? "Building your first version — it'll appear here as soon as the code is done." :
                kind === "slides" ? "Describe your talk on the left and your deck will show up here." : "Describe what you want on the left and it'll show up here, running live."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
