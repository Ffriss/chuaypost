import "server-only";
import OpenAI from "openai";
import type { PostType } from "@/services/captionComposer";
import { buildSystemPrompt, buildUserPrompt } from "./prompts";
import {
  aiResponseSchema,
  buildResponseJsonSchema,
  type AiResponse,
} from "./schema";

export class AiNotConfiguredError extends Error {}
export class AiUpstreamError extends Error {}

export type GenerateInput = {
  postType: PostType;
  includeHashtags: boolean;
  productName: string;
  sellerNotes: string | null;
  images: Buffer[]; // JPEG, already downscaled
};

export type GenerateOutput = {
  model: string;
  result: AiResponse;
  inputTokens: number | null;
  outputTokens: number | null;
};

// Model is configurable so it can be changed without code changes.
const model = () => process.env.OPENAI_MODEL || "gpt-4.1-mini";
const isMock = () =>
  process.env.OPENAI_MOCK === "true" && process.env.NODE_ENV !== "production";

export async function generateListing(
  input: GenerateInput,
): Promise<GenerateOutput> {
  if (isMock()) return mockListing(input);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new AiNotConfiguredError("OPENAI_API_KEY is not set");

  const client = new OpenAI({ apiKey, timeout: 60_000, maxRetries: 1 });

  let completion: OpenAI.Chat.Completions.ChatCompletion;
  try {
    completion = await client.chat.completions.create({
      model: model(),
      max_completion_tokens: 2000,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "vintage_listing",
          strict: true,
          schema: buildResponseJsonSchema(input.includeHashtags),
        },
      },
      messages: [
        {
          role: "system",
          content: buildSystemPrompt(input.postType, input.includeHashtags),
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: buildUserPrompt({
                productName: input.productName,
                sellerNotes: input.sellerNotes,
                imageCount: input.images.length,
              }),
            },
            ...input.images.map((buffer) => ({
              type: "image_url" as const,
              image_url: {
                url: `data:image/jpeg;base64,${buffer.toString("base64")}`,
                detail: "auto" as const,
              },
            })),
          ],
        },
      ],
    });
  } catch (error) {
    throw new AiUpstreamError(
      error instanceof Error ? error.message : "OpenAI request failed",
    );
  }

  const message = completion.choices[0]?.message;
  if (message?.refusal)
    throw new AiUpstreamError(`refusal: ${message.refusal}`);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(message?.content ?? "");
  } catch {
    throw new AiUpstreamError("model returned invalid JSON");
  }
  const parsed = aiResponseSchema.safeParse(parsedJson);
  if (!parsed.success)
    throw new AiUpstreamError("model response failed validation");

  return {
    model: completion.model,
    result: parsed.data,
    inputTokens: completion.usage?.prompt_tokens ?? null,
    outputTokens: completion.usage?.completion_tokens ?? null,
  };
}

// Development-only fake response (OPENAI_MOCK=true) so the whole flow can be
// tried without an API key or cost. Never used in production builds.
function mockListing(input: GenerateInput): GenerateOutput {
  const auction = input.postType === "auction";
  return {
    model: "mock",
    inputTokens: 0,
    outputTokens: 0,
    result: {
      detected_attributes: {
        colors: ["(ตัวอย่าง) ดำ"],
        pattern: "(ตัวอย่าง) สีพื้น",
        graphic_description: "(ตัวอย่าง) กราฟิกด้านหน้า",
        style: "(ตัวอย่าง) เสื้อยืดคอกลม",
        visible_text: [],
        visible_condition_notes: [],
        uncertain: ["นี่คือข้อความตัวอย่างจากโหมดทดสอบ ไม่ได้วิเคราะห์รูปจริง"],
      },
      description_th: `[โหมดทดสอบ] ${input.productName} ภาพนี้ยังไม่ได้ถูกวิเคราะห์โดย AI จริง`,
      caption_th: auction
        ? `🔥 เปิดประมูล ${input.productName}\n[โหมดทดสอบ] ข้อความตัวอย่างสำหรับโพสต์ประมูล\nดูรูปให้ครบทุกรูปก่อนบิดนะ`
        : `✨ ${input.productName}\n[โหมดทดสอบ] ข้อความตัวอย่างสำหรับโพสต์ขาย\nสนใจทักแชทได้เลย`,
      ...(input.includeHashtags
        ? { hashtags: ["#เสื้อวินเทจ", "#vintage", "#เสื้อมือสอง"] }
        : {}),
    },
  };
}
