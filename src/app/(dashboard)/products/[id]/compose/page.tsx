import Link from "next/link";
import { notFound } from "next/navigation";
import { Composer, type Generation } from "@/components/posts/Composer";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";
import { getProductWithImages } from "@/services/productQueries";

export const metadata = { title: "สร้างโพสต์ · ChuayPost" };

export default async function ComposePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const result = await getProductWithImages(supabase, id);
  if (!result) notFound();
  const { product, images } = result;

  const { data: history } = await supabase
    .from("ai_generations")
    .select(
      "id, post_type, include_hashtags, description_th, caption_th, hashtags, detected_attributes, model, created_at",
    )
    .eq("product_id", id)
    .order("created_at", { ascending: false })
    .limit(20);

  // Main image first, the rest in gallery order.
  const ordered = [...images].sort(
    (a, b) => Number(b.is_main) - Number(a.is_main),
  );

  return (
    <section className="flex flex-col gap-4">
      <div>
        <Link href={`/products/${product.id}`} className="text-sm opacity-60">
          ← {product.name}
        </Link>
        <h1 className="text-2xl font-bold">สร้างโพสต์</h1>
      </div>
      {images.length === 0 ? (
        <p>
          กรุณา
          <Link href={`/products/${product.id}`} className="underline">
            อัปโหลดรูป
          </Link>
          ก่อน
        </p>
      ) : (
        <Composer
          product={{
            id: product.id,
            name: product.name,
            price: product.price,
            chest: product.chest,
            length: product.length,
          }}
          images={ordered.map((i) => ({
            id: i.id,
            url: i.url,
            is_main: i.is_main,
          }))}
          history={(history ?? []) as Generation[]}
        />
      )}
    </section>
  );
}
