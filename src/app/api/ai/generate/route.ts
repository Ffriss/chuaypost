import {
  fail,
  internalError,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import { AiNotConfiguredError, AiUpstreamError } from "@/lib/openai/client";
import { generateRequestSchema } from "@/lib/validation/post";
import {
  AI_GENERATIONS_PER_HOUR,
  GenerateInputError,
  generateForProduct,
  recentGenerationCount,
} from "@/services/aiService";

export const runtime = "nodejs";
export const maxDuration = 60; // seconds (Vercel): vision calls can be slow

// POST /api/ai/generate
// { productId, postType: "sale", salePrice, includeHashtags, imageIds? }
// { productId, postType: "auction", startingBid, bidIncrement, auctionEndsAt, includeHashtags, imageIds? }
export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, generateRequestSchema);
  if (body.response) return body.response;

  if ((await recentGenerationCount(auth.supabase)) >= AI_GENERATIONS_PER_HOUR) {
    return fail(
      429,
      "RATE_LIMITED",
      `สร้างด้วย AI ได้ไม่เกิน ${AI_GENERATIONS_PER_HOUR} ครั้งต่อชั่วโมง กรุณารอสักครู่`,
    );
  }

  try {
    const result = await generateForProduct(auth.supabase, body.data);
    if (!result) return notFound();
    return ok(result, 201);
  } catch (error) {
    if (error instanceof GenerateInputError) {
      return fail(400, "VALIDATION_ERROR", error.message);
    }
    if (error instanceof AiNotConfiguredError) {
      return fail(
        503,
        "NOT_CONFIGURED",
        "ยังไม่ได้ตั้งค่า OpenAI API key (OPENAI_API_KEY)",
      );
    }
    if (error instanceof AiUpstreamError) {
      console.error("[ai.generate.upstream]", error.message);
      return fail(
        502,
        "UPSTREAM_ERROR",
        "AI ตอบกลับไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
      );
    }
    return internalError("ai.generate", error);
  }
}
