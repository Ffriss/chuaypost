import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Composer, type Generation } from "@/components/posts/Composer";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";
import { EDITABLE_POST_STATUSES } from "@/lib/validation/post";
import { getProductWithImages } from "@/services/productQueries";

export const metadata = { title: "แก้ไขร่าง · ChuayPost" };

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: post } = await supabase
    .from("posts")
    .select("*, post_images(product_image_id, sort_order)")
    .eq("id", id)
    .maybeSingle();
  if (!post) notFound();
  if (!EDITABLE_POST_STATUSES.includes(post.status)) redirect(`/posts/${id}`);

  const result = await getProductWithImages(supabase, post.product_id);
  if (!result) notFound();
  const { product, images } = result;

  const { data: history } = await supabase
    .from("ai_generations")
    .select(
      "id, post_type, include_hashtags, description_th, caption_th, hashtags, detected_attributes, model, created_at",
    )
    .eq("product_id", product.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const ordered = [...images].sort(
    (a, b) => Number(b.is_main) - Number(a.is_main),
  );

  return (
    <section className="flex flex-col gap-4">
      <div>
        <Link href={`/posts/${id}`} className="text-sm opacity-60">
          ← กลับไปที่โพสต์
        </Link>
        <h1 className="text-2xl font-bold">แก้ไขร่าง: {product.name}</h1>
      </div>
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
        draft={{
          id: post.id,
          postType: post.post_type,
          salePrice: post.sale_price,
          startingBid: post.starting_bid,
          bidIncrement: post.bid_increment,
          auctionEndsAt: post.auction_ends_at,
          body: post.body,
          includeHashtags: post.include_hashtags,
          hashtags: post.hashtags,
          imageIds: [...post.post_images]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((l) => l.product_image_id),
          aiGenerationId: post.ai_generation_id,
        }}
      />
    </section>
  );
}
