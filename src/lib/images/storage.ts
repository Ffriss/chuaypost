import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const IMAGE_BUCKET = "product-images";
export const MAX_IMAGES_PER_PRODUCT = 10;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type AllowedImageType = keyof typeof ALLOWED_IMAGE_TYPES;

type Supabase = SupabaseClient<Database>;

// Path convention: {user_id}/{product_id}/{original|display}/{file}
export const originalPath = (
  userId: string,
  productId: string,
  imageId: string,
  ext: string,
) => `${userId}/${productId}/original/${imageId}.${ext}`;

// A new display file name per edit, so browsers never show a stale cached image.
export const displayPath = (
  userId: string,
  productId: string,
  imageId: string,
) => `${userId}/${productId}/display/${imageId}-${Date.now()}.webp`;

export async function downloadObject(supabase: Supabase, path: string) {
  const { data, error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .download(path);
  if (error || !data) throw error ?? new Error(`download failed: ${path}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function uploadObject(
  supabase: Supabase,
  path: string,
  body: Buffer,
  contentType: string,
) {
  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, body, { contentType, upsert: false });
  if (error) throw error;
}

export async function removeObjects(supabase: Supabase, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove(paths);
  if (error) console.error("[storage.remove]", error);
}

/** Signed read URLs (1 hour) for a list of storage paths. */
export async function signedUrlMap(
  supabase: Supabase,
  paths: string[],
): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .createSignedUrls(paths, 60 * 60);
  if (error || !data) {
    console.error("[storage.createSignedUrls]", error);
    return {};
  }
  const map: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
  }
  return map;
}
