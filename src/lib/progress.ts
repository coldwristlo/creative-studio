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
  const update = issue ? "The AI reported a problem. See the details below."
    : label === "Plan" ? "The AI is preparing the approach for your request."
    : label === "Build" ? "The AI is working on your requested version."
    : label === "Review" ? "The AI is reviewing its work."
    : label === "Answer" ? "The AI is preparing your answer."
    : "Your AI is working. I’ll show the updates it sends.";
  return { label, detail, issue, update };
}