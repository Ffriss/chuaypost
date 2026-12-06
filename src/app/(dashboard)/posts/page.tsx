import Link from "next/link";
import {
  AuctionClosing,
  PostStatusBadge,
  PostTypeBadge,
} from "@/components/posts/PostBadges";
import { formatThaiDateTime } from "@/lib/datetime";
import { isFacebookConfigured } from "@/lib/facebook/config";
import {
  createSupabaseServerClient,
  getCurrentUser,
} from "@/lib/supabase/serverClient";
import { syncDuePosts } from "@/services/publishService";
import {
  POST_STATUSES,
  POST_STATUS_LABELS,
  type PostStatus,
} from "@/lib/validation/post";
import { POST_TYPE_LABELS, type PostType } from "@/services/captionComposer";

export const metadata = { title: "โพสต์ · ChuayPost" };

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  const params = await searchParams;
  const status = POST_STATUSES.includes(params.status as PostStatus)
    ? (params.status as PostStatus)
    : undefined;
  const type =
    params.type === "sale" || params.type === "auction"
      ? (params.type as PostType)
      : undefined;

  const supabase = await createSupabaseServerClient();

  // Scheduled posts whose time has passed: ask Facebook if they went live.
  // (Vercel Hobby cron runs only daily, so we also sync when this page opens.)
  const user = await getCurrentUser();
  if (user && isFacebookConfigured()) {
    await syncDuePosts(user.id).catch((e) => console.error("[posts.sync]", e));
  }

  let query = supabase
    .from("posts")
    .select(
      "id, post_type, status, caption, sale_price, starting_bid, auction_ends_at, created_at, updated_at, last_error, products(id, name)",
    )
    .order("updated_at", { ascending: false })
    .limit(100);
  if (status) query = query.eq("status", status);
  if (type) query = query.eq("post_type", type);
  const { data: posts, error } = await query;

  const href = (next: { status?: string; type?: string }) => {
    const q = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    const t = "type" in next ? next.type : type;
    if (s) q.set("status", s);
    if (t) q.set("type", t);
    const qs = q.toString();
    return qs ? `/posts?${qs}` : "/posts";
  };
  const chip = (active: boolean, link: string, label: string) => (
    <Link
      key={link + label}
      href={link}
      className={`rounded-full px-3 py-1 text-sm ${
        active
          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
          : "border border-neutral-300 dark:border-neutral-700"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">โพสต์</h1>

      <nav className="flex flex-wrap gap-2" aria-label="กรองตามสถานะ">
        {chip(!status, href({ status: undefined }), "ทุกสถานะ")}
        {POST_STATUSES.filter((s) => s !== "publishing").map((s) =>
          chip(status === s, href({ status: s }), POST_STATUS_LABELS[s]),
        )}
      </nav>
      <nav className="flex flex-wrap gap-2" aria-label="กรองตามประเภท">
        {chip(!type, href({ type: undefined }), "ทุกประเภท")}
        {(["sale", "auction"] as const).map((t) =>
          chip(type === t, href({ type: t }), POST_TYPE_LABELS[t]),
        )}
      </nav>

      {error && <p className="text-red-600">โหลดข้อมูลไม่สำเร็จ</p>}
      {posts && posts.length === 0 && (
        <p className="py-10 text-center opacity-60">
          ยังไม่มีโพสต์ ไปที่สินค้าแล้วกด “สร้างโพสต์”
        </p>
      )}

      <ul className="flex flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
        {posts?.map((post) => (
          <li key={post.id}>
            <Link
              href={`/posts/${post.id}`}
              className="flex flex-col gap-1 py-3 hover:bg-neutral-50 dark:hover:bg-neutral-900"
            >
              <div className="flex flex-wrap items-center gap-2">
                <PostStatusBadge status={post.status} />
                <PostTypeBadge type={post.post_type} />
                <span className="font-medium">
                  {post.products?.name ?? "สินค้าถูกลบ"}
                </span>
                {post.post_type === "auction" && post.auction_ends_at && (
                  <AuctionClosing endsAt={post.auction_ends_at} />
                )}
              </div>
              <p className="line-clamp-1 text-sm opacity-70">
                {post.caption.split("\n")[0]}
              </p>
              <span className="text-xs opacity-50">
                แก้ไขล่าสุด {formatThaiDateTime(post.updated_at)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
