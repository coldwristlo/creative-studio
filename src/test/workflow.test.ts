import { describe, expect, it } from "vitest";
import { workflowSections, withWorkflow } from "@/lib/ai/workflow";

describe("AI Brain playbook selection", () => {
  it("keeps chat conversational regardless of build flag", () => {
    expect(workflowSections("chat", false)).toEqual(["chat"]);
    expect(workflowSections("chat", true)).toEqual(["chat"]);
  });

  it("does not apply visual instructions to a website question", () => {
    expect(workflowSections("website", false)).toEqual(["chat"]);
  });

  it("does not apply visual instructions to a slideshow question", () => {
    expect(workflowSections("slides", false)).toEqual(["chat"]);
  });

  it("adds the visual playbook only to website builds", () => {
    expect(workflowSections("website", true)).toEqual(["core", "design"]);
  });

  it("adds the slides playbook only to slideshow builds", () => {
    expect(workflowSections("slides", true)).toEqual(["core", "design", "slides"]);
  });

  it("fits the reserved 6000-character workflow budget for edits", () => {
    for (const mode of ["chat", "website", "slides"] as const) {
      expect(withWorkflow(mode, true, "").length).toBeLessThan(6000);
    }
  });
});