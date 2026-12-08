import { afterEach, describe, expect, it, vi } from "vitest";
import { handleChat, isSmallTalk, stripHtml, updatePrompt } from "@/lib/ai/chat.server";

vi.mock("@/lib/ai/vision.server", () => ({ describeImages: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

describe("builder small talk", () => {
  it("treats a greeting as chat, not a build", () => expect(isSmallTalk("hi")).toBe(true));
  it("builds when a topic is given", () => expect(isSmallTalk("a slideshow about volcanoes")).toBe(false));
});

describe("builder updates", () => {
  it("drops old HTML from history", () => expect(stripHtml("Here.\n```html\n<html></html>\n```")).not.toContain("<html"));
  it("sends the current document with an edit", () => expect(updatePrompt("website", "make it blue", "<html><body>Bakery</body></html>")).toContain("Bakery"));
});

describe("builder stream completion", () => {
  async function runBuild(done: boolean) {
    const events = [
      { type: "token", content: "<!doctype html><html><body>Bakery</body></html>" },
      ...(done ? [{ type: "done" }] : []),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
      { headers: { "Content-Type": "text/event-stream" } },
    )));
    const response = await handleChat(new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "website",
        messages: [{ id: "user-1", role: "user", parts: [{ type: "text", text: "Build a bakery website" }] }],
      }),
    }));
    return response.text();
  }

  it("reports a stream that ends without the server's completion event", async () => {
    const output = await runBuild(false);
    expect(output).toContain('"type":"error"');
    expect(output).toContain("Your AI server stopped before it finished.");
  });

  it("finishes a stream when the server confirms completion", async () => {
    const output = await runBuild(true);
    expect(output).toContain('"type":"text-end"');
    expect(output).not.toContain('"type":"error"');
  });
});

describe("builder questions", () => {
  it("answers a question instead of building", async () => {
    const { isTalk } = await import("@/lib/ai/chat.server");
    expect(isTalk("what font did you use?")).toBe(true);
    expect(isTalk("how does the menu work")).toBe(true);
    expect(isTalk("make the background blue")).toBe(false);
    expect(isTalk("can you add a contact form?")).toBe(false);
  });
});

describe("transient server recovery", () => {
  it("retries one failed connection before the stream opens", async () => {
    const success = new Response(`data: ${JSON.stringify({ type: "token", content: "Hello" })}\n\ndata: ${JSON.stringify({ type: "done" })}\n\n`);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }))
      .mockResolvedValueOnce(success);
    vi.stubGlobal("fetch", fetchMock);

    const response = await handleChat(new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "chat",
        messages: [{ id: "user-1", role: "user", parts: [{ type: "text", text: "Hello" }] }],
      }),
    }));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await response.text()).toContain('"type":"text-end"');
  }, 5_000);
});
