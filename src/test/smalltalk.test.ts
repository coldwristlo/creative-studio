import { describe, expect, it } from "vitest";
import { isSmallTalk, stripHtml, updatePrompt } from "@/lib/ai/chat.server";

describe("builder small talk", () => {
  it("treats a greeting as chat, not a build", () => expect(isSmallTalk("hi")).toBe(true));
  it("builds when a topic is given", () => expect(isSmallTalk("a slideshow about volcanoes")).toBe(false));
});

describe("builder updates", () => {
  it("drops old HTML from history", () => expect(stripHtml("Here.\n```html\n<html></html>\n```")).not.toContain("<html"));
  it("sends the current document with an edit", () => expect(updatePrompt("website", "make it blue", "<html><body>Bakery</body></html>")).toContain("Bakery"));
});

import { cutOffNote } from "@/lib/ai/chat.server";
describe("cutOffNote", () => {
  it("flags unfinished HTML", () => expect(cutOffNote("```html\n<!doctype html><html><body>", "website")).toContain("stopped"));
  it("ignores finished HTML", () => expect(cutOffNote("<html></html>", "website")).toBe(""));
  it("ignores chat", () => expect(cutOffNote("<html>", "chat")).toBe(""));
});
