import { POST_TYPE_LABELS, type PostType } from "@/services/captionComposer";

// Approximation of how the post will look on a Facebook Page.
export function FacebookPreview({
  caption,
  imageUrls,
  postType,
}: {
  caption: string;
  imageUrls: string[];
  postType: PostType;
}) {
  const shown = imageUrls.slice(0, 4);
  const extra = imageUrls.length - shown.length;

  return (
    <article className="overflow-hidden rounded-lg border border-neutral-200 bg-white text-neutral-900 shadow-sm dark:border-neutral-700">
      <header className="flex items-center gap-2 p-3">
        <div className="h-9 w-9 rounded-full bg-neutral-300" aria-hidden />
        <div className="flex-1">
          <div className="text-sm font-semibold">เพจของคุณ</div>
          <div className="text-xs text-neutral-500">ตัวอย่างโพสต์</div>
        </div>
        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
          {POST_TYPE_LABELS[postType]}
        </span>
      </header>
      <p className="px-3 pb-3 text-sm break-words whitespace-pre-line">
        {caption}
      </p>
      {shown.length > 0 && (
        <div
          className={`grid gap-0.5 ${shown.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}
        >
          {shown.map((url, i) => (
            <div
              key={url}
              className={`relative bg-neutral-100 ${
                shown.length === 3 && i === 0
                  ? "col-span-2 aspect-[2/1]"
                  : "aspect-square"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
              <img src={url} alt="" className="h-full w-full object-cover" />
              {i === shown.length - 1 && extra > 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl font-bold text-white">
                  +{extra}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
