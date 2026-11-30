import { describe, expect, it } from "vitest";
import { isSmallTalk } from "@/lib/ai/chat.server";

describe("builder small talk", () => {
  it("treats a greeting as chat, not a build", () => expect(isSmallTalk("hi")).toBe(true));
  it("builds when a topic is given", () => expect(isSmallTalk("a slideshow about volcanoes")).toBe(false));
});
