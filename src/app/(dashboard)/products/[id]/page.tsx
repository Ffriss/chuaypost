import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageManager } from "@/components/images/ImageManager";
import {
  AuctionClosing,
  PostStatusBadge,
  PostTypeBadge,
} from "@/components/posts/PostBadges";
import { formatThaiDateTime } from "@/lib/datetime";
import { ProductActions } from "@/components/products/ProductActions";
import { StatusBadge } from "@/components/products/StatusBadge";
import { buttonPrimary, cardClass } from "@/components/ui/styles";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";
import { readEditParams } from "@/lib/validation/image";
import { getProductWithImages } from "@/services/productQueries";

export const metadata = { title: "รายละเอียดสินค้า · ChuayPost" };

const formatBaht = (n: number) => `${n.toLocaleString("th-TH")} บาท`;

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const result = await getProductWithImages(supabase, id);
  if (!result) notFound();
  const { product, images } = result;
  const { data: posts } = await supabase
    .from("posts")
    .select("id, post_type, status, auction_ends_at, updated_at")
    .eq("product_id", product.id)
    .order("updated_at", { ascending: false });

  const fact = (label: string, value: string) => (
    <div>
      <dt className="text-xs opacity-60">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/products" className="text-sm opacity-60">
          ← สินค้าทั้งหมด
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{product.name}</h1>
          <StatusBadge status={product.status} />
        </div>
      </div>

      <div className={cardClass}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {fact(
            "ราคาขาย",
            product.price !== null ? formatBaht(product.price) : "ไม่ได้ระบุ",
          )}
          {fact(
            "รอบอก",
            product.chest !== null ? `${product.chest} นิ้ว` : "—",
          )}
          {fact(
            "ความยาว",
            product.length !== null ? `${product.length} นิ้ว` : "—",
          )}
          {fact("รูป", `${images.length} รูป`)}
        </dl>
        {product.notes && (
          <p className="mt-4 text-sm whitespace-pre-line">
            <span className="opacity-60">หมายเหตุ: </span>
            {product.notes}
          </p>
        )}
        <div className="mt-4">
          <ProductActions productId={product.id} status={product.status} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">รูปสินค้า</h2>
        <ImageManager
          productId={product.id}
          images={images.map((i) => ({
            id: i.id,
            url: i.url,
            is_main: i.is_main,
            edits: readEditParams(i.edit_params),
          }))}
        />
      </div>

      <div
        className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}
      >
        <div>
          <h2 className="font-bold">สร้างโพสต์ด้วย AI</h2>
          <p className="text-sm opacity-70">
            เลือกขายปกติหรือประมูล แล้วให้ AI ร่างคำบรรยายจากรูป
          </p>
        </div>
        {images.length > 0 ? (
          <Link
            href={`/products/${product.id}/compose`}
            className={buttonPrimary}
          >
            สร้างโพสต์ →
          </Link>
        ) : (
          <span className="text-sm opacity-60">
            อัปโหลดรูปก่อนอย่างน้อย 1 รูป
          </span>
        )}
      </div>

      {posts && posts.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">โพสต์ของสินค้านี้</h2>
          <ul className="flex flex-col gap-1">
            {posts.map((post) => (
              <li key={post.id}>
                <Link
                  href={`/posts/${post.id}`}
                  className="flex flex-wrap items-center gap-2 rounded px-2 py-1 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                >
                  <PostStatusBadge status={post.status} />
                  <PostTypeBadge type={post.post_type} />
                  {post.post_type === "auction" && post.auction_ends_at && (
                    <AuctionClosing endsAt={post.auction_ends_at} />
                  )}
                  <span className="text-xs opacity-50">
                    แก้ไขล่าสุด {formatThaiDateTime(post.updated_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
