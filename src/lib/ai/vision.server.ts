import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";

/** Turns attached images into a text description, since the user's server only accepts text. */
export async function describeImages(urls: string[], question: string): Promise<string> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions:
      "Describe each image in detail so another AI that cannot see it can use it: all visible text (transcribe exactly), layout, colors, objects, people, charts and data. Number the images. Include every question, problem, equation or task shown, word for word, so it can be solved. No preamble.",
    input: [{
      role: "user",
      content: [
        { type: "input_text", text: `The user's message: ${question || "(no text)"}` },
        ...urls.map((u) => ({ type: "input_image" as const, image_url: u, detail: "auto" as const })),
      ],
    }],
  });
  let out = "";
  try {
    for await (const ev of stream) if (ev.type === "response.output_text.delta") out += ev.delta;
  } catch (e) {
    if (e instanceof GatewayError) console.error("vision", e.code, e.httpStatus);
    throw new Error("Couldn't read the attached image. Please try again.");
  }
  return out.trim();
}
