import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  displayPath,
  downloadObject,
  removeObjects,
  uploadObject,
} from "@/lib/images/storage";
import { renderDisplayImage } from "@/lib/images/process";
import type { EditParams } from "@/lib/validation/image";

type Supabase = SupabaseClient<Database>;

/** Loads an image row the user owns (RLS hides others), or null. */
export async function getOwnedImage(supabase: Supabase, imageId: string) {
  const { data } = await supabase
    .from("product_images")
    .select("*")
    .eq("id", imageId)
    .maybeSingle();
  return data;
}

/**
 * Re-renders the display file from the original with the given edits,
 * swaps it in, and removes the previous display file.
 */
export async function applyEdits(
  supabase: Supabase,
  userId: string,
  image: Database["public"]["Tables"]["product_images"]["Row"],
  edits: EditParams,
) {
  const original = await downloadObject(supabase, image.original_path);
  const rendered = await renderDisplayImage(original, edits);
  const newPath = displayPath(userId, image.product_id, image.id);
  await uploadObject(supabase, newPath, rendered.buffer, "image/webp");

  const { data, error } = await supabase
    .from("product_images")
    .update({
      storage_path: newPath,
      width: rendered.width,
      height: rendered.height,
      size_bytes: rendered.size,
      edit_params: edits,
    })
    .eq("id", image.id)
    .select()
    .single();
  if (error) {
    await removeObjects(supabase, [newPath]);
    throw error;
  }
  await removeObjects(supabase, [image.storage_path]);
  return data;
}

/** Makes one image the main image (only one allowed per product). */
export async function setMainImage(
  supabase: Supabase,
  productId: string,
  imageId: string,
) {
  // Unset first: the partial unique index forbids two main images at once.
  const { error: unsetError } = await supabase
    .from("product_images")
    .update({ is_main: false })
    .eq("product_id", productId)
    .eq("is_main", true);
  if (unsetError) throw unsetError;

  const { error } = await supabase
    .from("product_images")
    .update({ is_main: true })
    .eq("id", imageId);
  if (error) throw error;
}
