import { formatThaiDateTime } from "@/lib/datetime";
import { POST_STATUS_LABELS, type PostStatus } from "@/lib/validation/post";
import { POST_TYPE_LABELS, type PostType } from "@/services/captionComposer";

const STATUS_COLORS: Record<PostStatus, string> = {
  draft:
    "bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200",
  scheduled: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  publishing:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  published:
    "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  failed: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

const pill = "inline-block rounded-full px-2 py-0.5 text-xs font-medium";

export function PostStatusBadge({ status }: { status: PostStatus }) {
  return (
    <span className={`${pill} ${STATUS_COLORS[status]}`}>
      {POST_STATUS_LABELS[status]}
    </span>
  );
}

export function PostTypeBadge({ type }: { type: PostType }) {
  return (
    <span
      className={`${pill} ${
        type === "auction"
          ? "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300"
          : "border border-neutral-300 dark:border-neutral-700"
      }`}
    >
      {POST_TYPE_LABELS[type]}
    </span>
  );
}

/** "ปิด ส. 28 พ.ย. 69 เวลา 21:00 น." or "ปิดประมูลแล้ว" once the time has passed. */
export function AuctionClosing({ endsAt }: { endsAt: string }) {
  const closed = new Date(endsAt).getTime() <= Date.now();
  return closed ? (
    <span className={`${pill} bg-neutral-800 text-white`}>ปิดประมูลแล้ว</span>
  ) : (
    <span className="text-xs opacity-70">ปิด {formatThaiDateTime(endsAt)}</span>
  );
}
