import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { downloadObject } from "@/lib/images/storage";
import { renderAiImage } from "@/lib/images/process";
import { generateListing } from "@/lib/openai/client";
import { PROMPT_VERSIONS } from "@/lib/openai/prompts";
import { MAX_AI_IMAGES, type GenerateRequest } from "@/lib/validation/post";
import {
  composeCaption,
  findPriceLikeText,
  normalizeHashtags,
  stripHashtags,
  type PostTerms,
} from "@/services/captionComposer";
import { sortImages } from "@/services/productQueries";

type Supabase = SupabaseClient<Database>;

export const AI_GENERATIONS_PER_HOUR = 20;

export class GenerateInputError extends Error {}

export function termsFromRequest(req: GenerateRequest): PostTerms {
  return req.postType === "sale"
    ? { postType: "sale", salePrice: req.salePrice }
    : {
        postType: "auction",
        startingBid: req.startingBid,
        bidIncrement: req.bidIncrement,
        auctionEndsAt: req.auctionEndsAt,
      };
}

/** How many generations this user made in the last hour (RLS scopes it to them). */
export async function recentGenerationCount(supabase: Supabase) {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("ai_generations")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);
  return count ?? 0;
}

export async function generateForProduct(
  supabase: Supabase,
  req: GenerateRequest,
) {
  const { data: product } = await supabase
    .from("products")
    .select("*, product_images(*)")
    .eq("id", req.productId)
    .maybeSingle();
  if (!product) return null;

  // Pick images: the requested ones (must belong to this product) or the
  // first few in gallery order, main image first.
  const ordered = sortImages(product.product_images).sort(
    (a, b) => Number(b.is_main) - Number(a.is_main),
  );
  let chosen = ordered.slice(0, MAX_AI_IMAGES);
  if (req.imageIds) {
    const byId = new Map(ordered.map((i) => [i.id, i]));
    if (req.imageIds.some((id) => !byId.has(id))) {
      throw new GenerateInputError("มีรูปที่ไม่ใช่ของสินค้านี้");
    }
    chosen = ordered.filter((i) => req.imageIds!.includes(i.id));
  }
  if (chosen.length === 0) {
    throw new GenerateInputError("กรุณาอัปโหลดรูปสินค้าก่อน");
  }

  const images = await Promise.all(
    chosen.map(async (i) =>
      renderAiImage(await downloadObject(supabase, i.storage_path)),
    ),
  );

  const output = await generateListing({
    postType: req.postType,
    includeHashtags: req.includeHashtags,
    productName: product.name,
    sellerNotes: product.notes,
    images,
  });

  // Enforce the hashtag toggle and the "no hashtags in body" rule in code too.
  const hashtags = req.includeHashtags
    ? normalizeHashtags(output.result.hashtags ?? [])
    : [];
  const captionBody = stripHashtags(output.result.caption_th);

  const terms = termsFromRequest(req);
  const measurements = { chest: product.chest, length: product.length };
  const snapshot = {
    ...terms,
    measurements,
    productName: product.name,
    sellerNotes: product.notes,
    imageIds: chosen.map((i) => i.id),
  };

  const { data: generation, error } = await supabase
    .from("ai_generations")
    .insert({
      product_id: product.id,
      post_type: req.postType,
      include_hashtags: req.includeHashtags,
      input_snapshot: snapshot as unknown as Json,
      model: output.model,
      prompt_version: PROMPT_VERSIONS[req.postType],
      detected_attributes: output.result.detected_attributes as unknown as Json,
      description_th: output.result.description_th,
      caption_th: captionBody,
      hashtags,
      input_tokens: output.inputTokens,
      output_tokens: output.outputTokens,
    })
    .select()
    .single();
  if (error) throw error;

  return {
    generation,
    caption: composeCaption({
      ...terms,
      body: captionBody,
      measurements,
      includeHashtags: req.includeHashtags,
      hashtags,
    }),
    priceWarnings: findPriceLikeText(
      `${captionBody}\n${output.result.description_th}`,
    ),
  };
}
