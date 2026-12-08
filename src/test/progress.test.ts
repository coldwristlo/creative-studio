import { describe, expect, it } from "vitest";
import { progressStep, readableSteps } from "@/lib/progress";

describe("readable build updates", () => {
  it("describes planning in a conversational sentence", () => {
    expect(progressStep("Architecture plan").update).toContain("I’m planning the structure");
  });

  it("describes code generation without claiming private reasoning", () => {
    expect(progressStep("DeepSeek is writing the website").update).toContain("I’m building the requested version now");
  });

  it("keeps the server's concrete detail in the narration", () => {
    expect(progressStep("Reviewing controls and keyboard input").update).toContain("Reviewing controls and keyboard input");
  });

  it("collapses repeated character counters", () => {
    expect(readableSteps("Still building… about 4k characters written\nStill building… about 8k characters written")).toEqual([
      "Still building… about 8k characters written",
    ]);
  });
});
