import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Code2, Loader2 } from "lucide-react";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { cn } from "@/lib/utils";

/** The AI's progress as separate steps, one per status line, newest last. */
export function WorkLog({ text, streaming }: { text: string; streaming: boolean }) {
  const steps = readableSteps(text);
  const [open, setOpen] = useState<boolean | null>(null);
  const shown = open ?? streaming;
  const started = useRef(Date.now());
  const [secs, setSecs] = useState<number | null>(null);
  const live = useRef(streaming);
  if (streaming) live.current = true;
  useEffect(() => { if (!streaming && live.current && secs === null) setSecs(Math.max(1, Math.round((Date.now() - started.current) / 1000))); }, [streaming, secs]);
  if (!steps.length) return null;
  return (
    <div className="text-sm">
      <button type="button" onClick={() => setOpen(!shown)} aria-expanded={shown}
        className="group flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground">
        <ChevronRight className={cn("size-3.5 transition-transform", shown && "rotate-90")} />
        {streaming ? <Shimmer>{steps[steps.length - 1] ?? "Working…"}</Shimmer>
          : <span>{`Worked through ${steps.length} step${steps.length === 1 ? "" : "s"}${secs ? ` · ${secs}s` : ""}`}</span>}
      </button>
      {shown && (
        <ol className="mt-3 ml-[7px] space-y-3 border-l border-border pl-5">
          {steps.map((s, i) => {
            const active = streaming && i === steps.length - 1;
            return (
              <li key={i} className="relative grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
                <span className="absolute -left-[27px] top-1 grid size-3.5 place-items-center rounded-full bg-card">
                  {active ? <Loader2 className="size-3.5 animate-spin text-primary" /> : <Check className="size-3 text-accent" />}
                </span>
                <span className={cn("col-span-2 text-[15px] leading-relaxed", active ? "font-medium text-foreground" : "text-foreground/75")}>{s}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** One line per step: repeated progress counters collapse into their latest value, and exact repeats are dropped. */
export function readableSteps(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const s = raw.trim();
    if (!s || s === out[out.length - 1]) continue;
    const progress = /^still (building|working)/i;
    if (progress.test(s)) {
      const at = out.findIndex((x) => progress.test(x));
      if (at !== -1) out.splice(at, 1);
    }
    out.push(s);
  }
  return out;
}

/** The code the AI is writing (or wrote); click to watch it line by line. */
export function CodeStep({ code, writing }: { code: string; writing: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLPreElement>(null);
  const lines = code ? code.split("\n").length : 0;
  useEffect(() => { if (open && writing && box.current) box.current.scrollTop = box.current.scrollHeight; }, [code, open, writing]);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background/60 text-sm">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-secondary/60">
        <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
        {writing ? <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" /> : <Code2 className="size-3.5 shrink-0 text-accent" />}
        <span className="min-w-0 flex-1 truncate">{writing ? <Shimmer>Writing the code…</Shimmer> : "Wrote the code"}</span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{lines} lines</span>
      </button>
      {open && (
        <pre ref={box} className="max-h-80 overflow-auto border-t border-border px-3 py-2 font-mono text-xs leading-relaxed text-muted-foreground">
          <code>{code || "…"}</code>
        </pre>
      )}
    </div>
  );
}

/** HTML written so far inside an unfinished ```html fence. */
export function partialCode(text: string): string {
  const i = text.search(/```html\s*\n?/i);
  return i === -1 ? "" : text.slice(i).replace(/^```html\s*\n?/i, "");
}
