import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { signedUrlMap } from "@/lib/images/storage";

type Supabase = SupabaseClient<Database>;
export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type ProductImageRow =
  Database["public"]["Tables"]["product_images"]["Row"];
export type ProductImageView = ProductImageRow & { url: string | null };

/** Product + its images (ordered, main first) with signed display URLs. */
export async function getProductWithImages(supabase: Supabase, id: string) {
  const { data: product } = await supabase
    .from("products")
    .select("*, product_images(*)")
    .eq("id", id)
    .maybeSingle();
  if (!product) return null;

  const { product_images: rows, ...rest } = product;
  const images = sortImages(rows);
  const urls = await signedUrlMap(
    supabase,
    images.map((i) => i.storage_path),
  );
  return {
    product: rest as ProductRow,
    images: images.map((i) => ({
      ...i,
      url: urls[i.storage_path] ?? null,
    })) as ProductImageView[],
  };
}

export function sortImages<
  T extends { sort_order: number; created_at: string },
>(rows: T[]) {
  return [...rows].sort(
    (a, b) =>
      a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
  );
}
