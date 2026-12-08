import { beforeEach, describe, expect, it } from "vitest";
import { buildDestination, consumeBuildHandoff, queueBuildHandoff } from "@/lib/build-handoff";

describe("Chat build handoff", () => {
  it("sends an explicit website request to Websites", () => {
    expect(buildDestination("make me a bakery website with a menu")).toBe("website");
  });

  it("sends an explicit game request to Websites", () => {
    expect(buildDestination("can you build a snake game?")).toBe("website");
  });

  it("sends an explicit deck request to Slideshows", () => {
    expect(buildDestination("create a presentation about volcanoes")).toBe("slides");
  });

  it("uses the first named deliverable", () => {
    expect(buildDestination("build a website with a slideshow about space")).toBe("website");
  });

  it("leaves questions and ordinary chat in Chat", () => {
    expect(buildDestination("how do I make a website?")).toBeNull();
    expect(buildDestination("what is a slideshow?")).toBeNull();
    expect(buildDestination("explain website design")).toBeNull();
  });

  describe("one-time delivery", () => {
    beforeEach(() => sessionStorage.clear());

    it("delivers the original request once to the selected tab", () => {
      queueBuildHandoff("slides", "Make a deck about bees");
      expect(consumeBuildHandoff("slides")).toBe("Make a deck about bees");
      expect(consumeBuildHandoff("slides")).toBeNull();
    });

    it("does not deliver a request to the wrong tab", () => {
      queueBuildHandoff("website", "Make a bakery site");
      expect(consumeBuildHandoff("slides")).toBeNull();
      expect(consumeBuildHandoff("website")).toBe("Make a bakery site");
    });
  });
});
