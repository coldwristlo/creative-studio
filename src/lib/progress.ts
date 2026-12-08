export function readableSteps(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const step = raw.trim();
    if (!step || step === out[out.length - 1]) continue;
    if (/^still (building|working)/i.test(step)) {
      const index = out.findIndex((item) => /^still (building|working)/i.test(item));
      if (index >= 0) out.splice(index, 1);
    }
    out.push(step);
  }
  return out;
}

export function progressStep(detail: string) {
  const issue = /\b(fail(?:ed|ure)?|error|skipped|timed out|didn't finish)\b/i.test(detail);
  const label = /critique|critic|review|verify|check|test/i.test(detail) ? "Review"
    : /plan|architecture|brief/i.test(detail) ? "Plan"
    : /build|writ|code|generat|part \d/i.test(detail) ? "Build"
    : /answer|respond/i.test(detail) ? "Answer"
    : /understand|analy|read|explor/i.test(detail) ? "Understand" : "Progress";
  // These are readable summaries of reported server activity, not invented private reasoning.
  const update = issue ? `I hit a problem while working on it: ${detail}`
    : label === "Plan" ? `I’m planning the structure before writing anything. ${detail}`
    : label === "Build" ? `I’m building the requested version now and keeping every part on your topic. ${detail}`
    : label === "Review" ? `I’m checking the work for missing pieces and obvious problems. ${detail}`
    : label === "Answer" ? `I’m putting your answer together. ${detail}`
    : `I’m working on it. Here’s the latest update: ${detail}`;
  return { label, detail, issue, update };
}