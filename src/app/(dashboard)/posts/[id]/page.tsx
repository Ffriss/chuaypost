import Link from "next/link";
import { notFound } from "next/navigation";
import { FacebookPreview } from "@/components/posts/FacebookPreview";
import { PostActions } from "@/components/posts/PostActions";
import {
  AuctionClosing,
  PostStatusBadge,
  PostTypeBadge,
} from "@/components/posts/PostBadges";
import { PublishPanel } from "@/components/posts/PublishPanel";
import { cardClass } from "@/components/ui/styles";
import { formatThaiDateTime } from "@/lib/datetime";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";
import { EDITABLE_POST_STATUSES } from "@/lib/validation/post";
import { getPostPreview } from "@/services/postService";

export const metadata = { title: "โพสต์ · ChuayPost" };

const ACTION_LABELS: Record<string, string> = {
  publish: "โพสต์ทันที",
  schedule: "ตั้งเวลา",
  cancel: "ยกเลิกตั้งเวลา",
  sync_status: "ตรวจสถานะ",
};

const baht = (n: number | null) =>
  n === null ? "—" : `${n.toLocaleString("th-TH")} บาท`;

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const preview = await getPostPreview(supabase, id);
  if (!preview) notFound();
  const { post, product, images, issues } = preview;
  const editable = EDITABLE_POST_STATUSES.includes(post.status);
  const [{ data: pages }, { data: attempts }] = await Promise.all([
    supabase
      .from("facebook_pages")
      .select("id, page_name")
      .eq("is_active", true)
      .order("page_name"),
    supabase
      .from("publish_attempts")
      .select("id, action, success, error_code, created_at")
      .eq("post_id", post.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const fact = (label: string, value: React.ReactNode) => (
    <div>
      <dt className="text-xs opacity-60">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );

  return (
    <section className="flex flex-col gap-4">
      <div>
        <Link href="/posts" className="text-sm opacity-60">
          ← โพสต์ทั้งหมด
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{product?.name ?? "โพสต์"}</h1>
          <PostStatusBadge status={post.status} />
          <PostTypeBadge type={post.post_type} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div className={cardClass}>
            <dl className="grid grid-cols-2 gap-4">
              {post.post_type === "sale" ? (
                fact("ราคาขาย", baht(post.sale_price))
              ) : (
                <>
                  {fact("ราคาเริ่มประมูล", baht(post.starting_bid))}
                  {fact("บิดขั้นต่ำครั้งละ", baht(post.bid_increment))}
                  {post.auction_ends_at &&
                    fact(
                      "ปิดประมูล",
                      <span className="flex flex-col gap-1">
                        {formatThaiDateTime(post.auction_ends_at)}
                        <AuctionClosing endsAt={post.auction_ends_at} />
                      </span>,
                    )}
                </>
              )}
              {fact("รูปในโพสต์", `${images.length} รูป`)}
              {fact("แฮชแท็ก", post.include_hashtags ? "ใส่" : "ไม่ใส่")}
              {fact("แก้ไขล่าสุด", formatThaiDateTime(post.updated_at))}
            </dl>
            {product && (
              <Link
                href={`/products/${product.id}`}
                className="mt-3 inline-block text-sm underline opacity-70"
              >
                ดูสินค้า
              </Link>
            )}
          </div>

          {post.last_error && (
            <p className="rounded bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
              ข้อผิดพลาดล่าสุด: {post.last_error}
            </p>
          )}

          {issues.length > 0 ? (
            <div className="rounded bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              <div className="font-medium">ต้องแก้ก่อนโพสต์:</div>
              <ul className="list-disc pl-5">
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          ) : (
            editable && (
              <p className="rounded bg-green-50 p-3 text-sm text-green-900 dark:bg-green-950 dark:text-green-200">
                ✓ ตรวจแล้ว: ราคา/เงื่อนไขในแคปชันตรงกับข้อมูล
                {post.post_type === "auction" ? " และมีข้อความเตือนครบ" : ""}
              </p>
            )
          )}

          <PostActions
            postId={post.id}
            editable={editable}
            caption={post.caption}
          />

          <PublishPanel
            postId={post.id}
            status={post.status}
            pages={pages ?? []}
            currentPageId={post.facebook_page_id}
            fbPostId={post.fb_post_id}
            scheduledAt={post.scheduled_at}
            auctionEndsAt={post.auction_ends_at}
            blocked={issues.length > 0}
          />

          {attempts && attempts.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium">
                ประวัติการโพสต์ ({attempts.length})
              </summary>
              <ul className="mt-2 flex flex-col gap-1">
                {attempts.map((a) => (
                  <li key={a.id} className="flex flex-wrap gap-2">
                    <span>{a.success ? "✓" : "✗"}</span>
                    <span>{ACTION_LABELS[a.action] ?? a.action}</span>
                    <span className="opacity-60">
                      {formatThaiDateTime(a.created_at)}
                    </span>
                    {!a.success && a.error_code && (
                      <span className="opacity-60">รหัส {a.error_code}</span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div className="flex flex-col gap-2 lg:sticky lg:top-4 lg:self-start">
          <h2 className="font-bold">ตัวอย่าง (ข้อความที่จะโพสต์จริง)</h2>
          <FacebookPreview
            caption={post.caption}
            postType={post.post_type}
            imageUrls={images
              .map((i) => i.url)
              .filter((u): u is string => Boolean(u))}
          />
        </div>
      </div>
    </section>
  );
}
