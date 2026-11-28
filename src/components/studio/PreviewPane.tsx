import { useRef, useState } from "react";
import { Download, ExternalLink, Maximize2, Monitor, MonitorPlay, Presentation, Smartphone, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BuildVersion } from "@/lib/studio";

export function PreviewPane({ version, kind, building }: { version: BuildVersion | null; kind: "website" | "slides"; building: boolean }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [reloadKey, setReloadKey] = useState(0);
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
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
        {version ? (
          <div ref={frameWrap}
            className={cn("overflow-hidden rounded-xl border bg-white shadow-2xl transition-all",
              kind === "slides" ? "aspect-video w-full max-w-5xl" : device === "mobile" ? "h-full max-h-[780px] w-[390px]" : "h-full w-full")}>
            {/* No allow-same-origin: generated code can't touch this app's storage or session. */}
            <iframe key={`${version.messageId}-${reloadKey}`} title="Generated preview" srcDoc={version.html}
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
