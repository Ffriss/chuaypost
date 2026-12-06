import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { signedUrlMap } from "@/lib/images/storage";
import {
  EDITABLE_POST_STATUSES,
  type CreatePostInput,
  type PostStatus,
  type UpdatePostInput,
} from "@/lib/validation/post";
import {
  checkCaption,
  composeCaption,
  normalizeHashtags,
  type Measurements,
  type PostTerms,
} from "@/services/captionComposer";

type Supabase = SupabaseClient<Database>;
export type PostRow = Database["public"]["Tables"]["posts"]["Row"];

/** Errors the API turns into 4xx responses with these Thai messages. */
export class PostError extends Error {
  constructor(
    message: string,
    public status: 400 | 404 | 409,
  ) {
    super(message);
  }
}

function termsOf(input: UpdatePostInput): PostTerms {
  return input.postType === "sale"
    ? { postType: "sale", salePrice: input.salePrice }
    : {
        postType: "auction",
        startingBid: input.startingBid,
        bidIncrement: input.bidIncrement,
        auctionEndsAt: input.auctionEndsAt,
      };
}

/** Rebuilds terms from a stored post row. */
export function termsOfRow(post: PostRow): PostTerms {
  return post.post_type === "sale"
    ? { postType: "sale", salePrice: post.sale_price! }
    : {
        postType: "auction",
        startingBid: post.starting_bid!,
        bidIncrement: post.bid_increment!,
        auctionEndsAt: post.auction_ends_at!,
      };
}

/** Columns derived from the input; the caption is always composed here. */
function buildColumns(input: UpdatePostInput, measurements: Measurements) {
  const terms = termsOf(input);
  const hashtags = input.includeHashtags
    ? normalizeHashtags(input.hashtags)
    : [];
  return {
    post_type: input.postType,
    sale_price: terms.postType === "sale" ? terms.salePrice : null,
    starting_bid: terms.postType === "auction" ? terms.startingBid : null,
    bid_increment: terms.postType === "auction" ? terms.bidIncrement : null,
    auction_ends_at:
      terms.postType === "auction"
        ? new Date(terms.auctionEndsAt).toISOString()
        : null,
    body: input.body,
    include_hashtags: input.includeHashtags,
    hashtags,
    ai_generation_id: input.aiGenerationId,
    caption: composeCaption({
      ...terms,
      body: input.body,
      measurements,
      includeHashtags: input.includeHashtags,
      hashtags,
    }),
  };
}

async function loadProduct(supabase: Supabase, productId: string) {
  const { data } = await supabase
    .from("products")
    .select("id, chest, length")
    .eq("id", productId)
    .maybeSingle();
  return data;
}

async function assertGenerationBelongs(
  supabase: Supabase,
  generationId: string | null,
  productId: string,
) {
  if (!generationId) return;
  const { data } = await supabase
    .from("ai_generations")
    .select("product_id")
    .eq("id", generationId)
    .maybeSingle();
  if (!data || data.product_id !== productId) {
    throw new PostError("ร่าง AI ที่อ้างถึงไม่ใช่ของสินค้านี้", 400);
  }
}

async function setImages(supabase: Supabase, postId: string, ids: string[]) {
  const { error } = await supabase.rpc("set_post_images", {
    p_post_id: postId,
    p_image_ids: ids,
  });
  if (error?.code === "22023") {
    throw new PostError("รูปที่เลือกไม่ใช่ของสินค้านี้ หรือเลือกซ้ำ", 400);
  }
  if (error) throw error;
}

export async function createDraft(
  supabase: Supabase,
  userId: string,
  input: CreatePostInput,
) {
  const product = await loadProduct(supabase, input.productId);
  if (!product) throw new PostError("ไม่พบสินค้า", 404);
  await assertGenerationBelongs(supabase, input.aiGenerationId, product.id);

  const { data: post, error } = await supabase
    .from("posts")
    .insert({
      ...buildColumns(input, product),
      user_id: userId,
      product_id: product.id,
      status: "draft",
    })
    .select()
    .single();
  if (error) throw error;

  try {
    await setImages(supabase, post.id, input.imageIds);
  } catch (e) {
    // Don't leave a post without images behind.
    await supabase.from("posts").delete().eq("id", post.id);
    throw e;
  }
  return post;
}

export async function updateDraft(
  supabase: Supabase,
  postId: string,
  input: UpdatePostInput,
) {
  const { data: existing } = await supabase
    .from("posts")
    .select("id, product_id, status")
    .eq("id", postId)
    .maybeSingle();
  if (!existing) throw new PostError("ไม่พบโพสต์", 404);
  if (!EDITABLE_POST_STATUSES.includes(existing.status)) {
    throw new PostError("แก้ไขได้เฉพาะโพสต์ที่เป็นฉบับร่างหรือล้มเหลว", 409);
  }
  const product = await loadProduct(supabase, existing.product_id);
  if (!product) throw new PostError("ไม่พบสินค้า", 404);
  await assertGenerationBelongs(supabase, input.aiGenerationId, product.id);

  await setImages(supabase, postId, input.imageIds);

  // Conditional update: only if it is still editable (no race with publishing).
  const { data, error } = await supabase
    .from("posts")
    .update({
      ...buildColumns(input, product),
      status: "draft",
      last_error: null,
    })
    .eq("id", postId)
    .in("status", EDITABLE_POST_STATUSES)
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data)
    throw new PostError("สถานะโพสต์เปลี่ยนไปแล้ว ลองโหลดหน้าใหม่", 409);
  return data;
}

export async function deleteDraft(supabase: Supabase, postId: string) {
  const { data, error } = await supabase
    .from("posts")
    .delete()
    .eq("id", postId)
    .in("status", EDITABLE_POST_STATUSES)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    const { data: exists } = await supabase
      .from("posts")
      .select("id")
      .eq("id", postId)
      .maybeSingle();
    throw exists
      ? new PostError("ลบได้เฉพาะโพสต์ที่เป็นฉบับร่างหรือล้มเหลว", 409)
      : new PostError("ไม่พบโพสต์", 404);
  }
}

/**
 * A post as it will be published: stored caption, images in order (signed
 * URLs) and the integrity check that publishing will run (Phase 7).
 */
export async function getPostPreview(supabase: Supabase, postId: string) {
  const { data: post } = await supabase
    .from("posts")
    .select(
      "*, products(id, name, chest, length), post_images(sort_order, product_images(id, storage_path))",
    )
    .eq("id", postId)
    .maybeSingle();
  if (!post) return null;

  const { products: product, post_images: links, ...row } = post;
  const ordered = [...links]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((l) => l.product_images)
    .filter((i): i is NonNullable<typeof i> => Boolean(i));
  const urls = await signedUrlMap(
    supabase,
    ordered.map((i) => i.storage_path),
  );

  const measurements = {
    chest: product?.chest ?? null,
    length: product?.length ?? null,
  };
  const issues = checkCaption(
    row.caption,
    termsOfRow(row as PostRow),
    measurements,
    row.include_hashtags,
  );
  if (
    row.post_type === "auction" &&
    row.auction_ends_at &&
    new Date(row.auction_ends_at).getTime() <= Date.now() &&
    EDITABLE_POST_STATUSES.includes(row.status as PostStatus)
  ) {
    issues.push("เวลาปิดประมูลผ่านไปแล้ว กรุณาแก้ไขเวลาปิดก่อนโพสต์");
  }

  return {
    post: row as PostRow,
    product: product ? { id: product.id, name: product.name } : null,
    images: ordered.map((i) => ({
      id: i.id,
      url: urls[i.storage_path] ?? null,
    })),
    issues,
  };
}
