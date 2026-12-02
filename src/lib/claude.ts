import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type * as z from "zod/v4";

export const MODEL = process.env.STUDY_BUDDY_MODEL || "claude-opus-5-5";

/** True when no Anthropic credentials are configured: the app then serves canned demo content. */
export const DEMO_MODE = !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN;

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic({ timeout: 10 * 60 * 1000, maxRetries: 2 });
  return client;
}

export class AIError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

/**
 * One structured-output call to Claude. Returns the parsed object or throws AIError.
 * Uses server-side refusal fallbacks so an over-cautious classifier decline on
 * ordinary study material is retried on a fallback model instead of failing.
 */
export async function structured<T extends z.ZodType>(opts: {
  schema: T;
  system: string;
  content: BetaContentBlockParam[];
  maxTokens?: number;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
}): Promise<z.infer<T>> {
  try {
    const res = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      output_config: {
        effort: opts.effort ?? "medium",
        format: betaZodOutputFormat(opts.schema),
      },
      messages: [{ role: "user", content: opts.content }],
    });
    if (res.stop_reason === "refusal") {
      throw new AIError("The AI declined to process this content. Try a different document.", 422);
    }
    if (res.stop_reason === "max_tokens") {
      throw new AIError("The response was too long and got cut off. Try a smaller document or module.", 502);
    }
    if (!res.parsed_output) throw new AIError("The AI returned an unreadable response. Please try again.");
    return res.parsed_output as z.infer<T>;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (err instanceof Anthropic.AuthenticationError) {
      throw new AIError("The Anthropic API key is invalid. Check ANTHROPIC_API_KEY.", 500);
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new AIError("The AI is busy right now (rate limited). Wait a minute and try again.", 429);
    }
    if (err instanceof Anthropic.BadRequestError) {
      throw new AIError(`The AI rejected the request: ${err.message}`, 400);
    }
    if (err instanceof Anthropic.APIError) {
      throw new AIError(`AI service error: ${err.message}`, 502);
    }
    throw err;
  }
}

/** Plain-text call, used to transcribe scanned PDFs that have no text layer. */
export async function transcribePdf(pdf: Buffer): Promise<string> {
  const stream = getClient().beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") },
          },
          {
            type: "text",
            text: "Transcribe all the readable text in this document, in reading order. Separate paragraphs with a blank line. Describe any important diagram in one bracketed line like [Diagram: ...]. Output only the transcription.",
          },
        ],
      },
    ],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new AIError("The AI declined to read this PDF.", 422);
  return msg.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { text: string }).text)
    .join("\n");
}
