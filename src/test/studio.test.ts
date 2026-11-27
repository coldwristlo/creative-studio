import { describe, expect, it } from "vitest";
import { extractHtml } from "@/lib/studio";

describe("extractHtml", () => {
  it("pulls a complete html block out of the reply", () => {
    const r = extractHtml("Built it.\n```html\n<!doctype html><html></html>\n```\nTry dark mode next.");
    expect(r.html).toBe("<!doctype html><html></html>");
    expect(r.prose).toContain("Try dark mode next.");
    expect(r.writing).toBe(false);
  });
  it("reports writing while the code block is still open", () => {
    const r = extractHtml("Here goes\n```html\n<!doctype html><html>");
    expect(r.html).toBeNull();
    expect(r.writing).toBe(true);
  });
  it("returns plain text untouched", () => {
    expect(extractHtml("hello").html).toBeNull();
  });
});
