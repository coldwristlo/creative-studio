import { useEffect, useRef, useState } from "react";
import { Circle, TriangleAlert, ChevronRight, Code2, Loader2 } from "lucide-react";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Reasoning, ReasoningTrigger } from "@/components/ai-elements/reasoning";
import { CollapsibleContent } from "@/components/ui/collapsible";
import { readableSteps, progressStep } from "@/lib/progress";
export { readableSteps } from "@/lib/progress";

/** The AI's progress as separate steps, one per status line, newest last. */
export function WorkLog({ text, streaming }: { text: string; streaming: boolean }) {
  const steps = readableSteps(text);
  const [open, setOpen] = useState<boolean | null>(null);
  const shown = open ?? streaming;
  if (!steps.length) return null;
  const current = progressStep(steps[steps.length - 1] ?? "Working");
  return (
    <Reasoning isStreaming={streaming} open={shown} onOpenChange={setOpen} className="mb-2 w-full min-w-0 text-sm">
      {streaming && (
        <div role="status" className="mb-4 max-w-2xl border-l-2 border-primary/60 pl-4">
          <p className="mb-1 text-xs font-medium text-muted-foreground">VibeDeck · working with you</p>
          <p className="text-base leading-7 text-foreground">{current.update}</p>
        </div>
      )}
      <ReasoningTrigger className="min-h-11 rounded-lg px-1 text-left font-medium text-foreground hover:bg-secondary/60">
        <ChevronRight className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", shown && "rotate-90")} />
        <span className="min-w-0 flex-1">{streaming ? `${current.label} · In progress` : "Activity"}</span>
        <span className="shrink-0 text-xs font-normal text-muted-foreground">{steps.length} updates</span>
      </ReasoningTrigger>
      <CollapsibleContent>
        <ol className="mt-2 ml-2 space-y-0 border-l border-border pl-5">
          {steps.map((s, i) => {
            const active = streaming && i === steps.length - 1;
            const step = progressStep(s);
            return (
              <li key={i} className="relative min-w-0 py-3">
                <span className="absolute -left-[28px] top-4 grid size-4 place-items-center bg-background">
                  {step.issue ? <TriangleAlert className="size-4 text-destructive" /> : active ? <Loader2 className="size-4 animate-spin text-primary motion-reduce:animate-none" /> : <Circle className="size-3 text-muted-foreground" />}
                </span>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="font-semibold text-foreground">{step.label}</span><span className={cn("text-xs", step.issue ? "text-destructive" : "text-muted-foreground")}>{step.issue ? "Issue reported" : active ? "In progress" : "Reported"}</span></div>
                <p className="mt-1 break-words text-sm leading-6 text-muted-foreground">{step.detail}</p>
              </li>
            );
          })}
        </ol>
      </CollapsibleContent>
    </Reasoning>
  );
}

/** One line per step: repeated progress counters collapse into their latest value, and exact repeats are dropped. */
/** The code the AI is writing (or wrote); click to watch it line by line. */
export function CodeStep({ code, writing }: { code: string; writing: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLPreElement>(null);
  const lines = code ? code.split("\n").length : 0;
  useEffect(() => { if (open && writing && box.current) box.current.scrollTop = box.current.scrollHeight; }, [code, open, writing]);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background/60 text-sm">
      <Button variant="ghost" type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal px-3 py-2 text-left">
        <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
        {writing ? <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" /> : <Code2 className="size-3.5 shrink-0 text-accent" />}
        <span className="min-w-0 flex-1 truncate">{writing ? <Shimmer>Writing the code…</Shimmer> : "Wrote the code"}</span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{lines} lines</span>
      </Button>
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
