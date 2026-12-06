"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import {
  formatThaiDateTime,
  parseBangkokLocal,
  toBangkokLocalInput,
} from "@/lib/datetime";
import {
  MAX_AI_IMAGES,
  MAX_POST_IMAGES,
  postTermsSchema,
} from "@/lib/validation/post";
import {
  POST_TYPE_LABELS,
  composeCaption,
  findPriceLikeText,
  normalizeHashtags,
  type PostTerms,
  type PostType,
} from "@/services/captionComposer";
import { FacebookPreview } from "@/components/posts/FacebookPreview";
import {
  buttonPrimary,
  buttonSecondary,
  cardClass,
  inputClass,
  labelClass,
  labelTextClass,
} from "@/components/ui/styles";

export type ComposerImage = {
  id: string;
  url: string | null;
  is_main: boolean;
};

export type Generation = {
  id: string;
  post_type: PostType;
  include_hashtags: boolean;
  description_th: string;
  caption_th: string;
  hashtags: string[];
  detected_attributes: unknown;
  model: string;
  created_at: string;
};

type Props = {
  product: {
    id: string;
    name: string;
    price: number | null;
    chest: number | null;
    length: number | null;
  };
  images: ComposerImage[];
  history: Generation[];
  /** When editing an existing draft. */
  draft?: DraftInit;
};

export type DraftInit = {
  id: string;
  postType: PostType;
  salePrice: number | null;
  startingBid: number | null;
  bidIncrement: number | null;
  auctionEndsAt: string | null;
  body: string;
  includeHashtags: boolean;
  hashtags: string[];
  imageIds: string[];
  aiGenerationId: string | null;
};

type Attributes = {
  colors?: string[];
  pattern?: string;
  graphic_description?: string;
  style?: string;
  visible_text?: string[];
  visible_condition_notes?: string[];
  uncertain?: string[];
};

const toNumber = (v: string) => (v.trim() === "" ? undefined : Number(v));

const numStr = (n: number | null | undefined) =>
  n === null || n === undefined ? "" : String(n);

export function Composer({
  product,
  images,
  history: initialHistory,
  draft,
}: Props) {
  const router = useRouter();
  // When editing a draft, start from the draft and the generation it came from.
  const initialGeneration = draft
    ? (initialHistory.find((g) => g.id === draft.aiGenerationId) ?? null)
    : (initialHistory[0] ?? null);

  // ----- step 1: post type + its values -----
  const [postType, setPostType] = useState<PostType>(draft?.postType ?? "sale");
  const [salePrice, setSalePrice] = useState(
    numStr(draft ? draft.salePrice : product.price),
  );
  const [startingBid, setStartingBid] = useState(numStr(draft?.startingBid));
  const [bidIncrement, setBidIncrement] = useState(numStr(draft?.bidIncrement));
  const [endsAtLocal, setEndsAtLocal] = useState(
    draft?.auctionEndsAt
      ? toBangkokLocalInput(new Date(draft.auctionEndsAt))
      : "",
  );
  const [includeHashtags, setIncludeHashtags] = useState(
    draft?.includeHashtags ?? false,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    images.slice(0, MAX_AI_IMAGES).map((i) => i.id),
  );

  // ----- step 2: AI draft (editable) -----
  const [history, setHistory] = useState(initialHistory);
  const [generation, setGeneration] = useState<Generation | null>(
    initialGeneration,
  );
  const [body, setBody] = useState(
    draft?.body ?? initialGeneration?.caption_th ?? "",
  );
  const [hashtagText, setHashtagText] = useState(
    (draft?.hashtags ?? initialGeneration?.hashtags ?? []).join(" "),
  );
  const [writeManually, setWriteManually] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // ----- step 4: images in the post, in order -----
  const knownIds = new Set(images.map((i) => i.id));
  const [postImageIds, setPostImageIds] = useState<string[]>(
    (draft?.imageIds ?? images.map((i) => i.id))
      .filter((id) => knownIds.has(id))
      .slice(0, MAX_POST_IMAGES),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Build + validate the terms exactly like the server does.
  const termsResult = useMemo(() => {
    const raw =
      postType === "sale"
        ? { postType, salePrice: toNumber(salePrice) }
        : {
            postType,
            startingBid: toNumber(startingBid),
            bidIncrement: toNumber(bidIncrement),
            auctionEndsAt: parseBangkokLocal(endsAtLocal)?.toISOString(),
          };
    return postTermsSchema.safeParse(raw);
  }, [postType, salePrice, startingBid, bidIncrement, endsAtLocal]);
  const terms: PostTerms | null = termsResult.success ? termsResult.data : null;
  const termsError = termsResult.success
    ? null
    : termsResult.error.issues[0]?.message;

  const measurements = { chest: product.chest, length: product.length };
  const hashtags = normalizeHashtags(hashtagText.split(/[\s,]+/));
  const caption =
    terms && body
      ? composeCaption({
          ...terms,
          body,
          measurements,
          includeHashtags,
          hashtags,
        })
      : null;
  const priceWarnings = findPriceLikeText(body);
  const typeMismatch = generation && generation.post_type !== postType;

  function loadGeneration(g: Generation) {
    setGeneration(g);
    setBody(g.caption_th);
    setHashtagText(g.hashtags.join(" "));
    setPostType(g.post_type);
    setIncludeHashtags(g.include_hashtags);
  }

  async function generate() {
    if (!terms) {
      setError(termsError ?? "กรุณากรอกข้อมูลให้ครบ");
      return;
    }
    if (selectedIds.length === 0) {
      setError("เลือกรูปให้ AI ดูอย่างน้อย 1 รูป");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ generation: Generation }>(
        "/api/ai/generate",
        {
          method: "POST",
          body: {
            ...terms,
            productId: product.id,
            imageIds: selectedIds,
            includeHashtags,
          },
        },
      );
      setHistory((h) => [result.generation, ...h]);
      setGeneration(result.generation);
      setBody(result.generation.caption_th);
      setHashtagText(result.generation.hashtags.join(" "));
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "สร้างไม่สำเร็จ กรุณาลองใหม่",
      );
    } finally {
      setPending(false);
    }
  }

  function togglePostImage(id: string) {
    setPostImageIds((ids) =>
      ids.includes(id)
        ? ids.filter((x) => x !== id)
        : ids.length >= MAX_POST_IMAGES
          ? ids
          : [...ids, id],
    );
  }

  function movePostImage(index: number, delta: -1 | 1) {
    setPostImageIds((ids) => {
      const next = [...ids];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  }

  async function saveDraft() {
    if (!terms) {
      setSaveError(termsError ?? "กรุณากรอกข้อมูลประเภทโพสต์ให้ครบ");
      return;
    }
    setSaving(true);
    setSaveError(null);
    const payload = {
      ...terms,
      body,
      includeHashtags,
      hashtags,
      imageIds: postImageIds,
      aiGenerationId: generation?.id ?? null,
    };
    try {
      const saved = draft
        ? await apiFetch<{ id: string }>(`/api/posts/${draft.id}`, {
            method: "PATCH",
            body: payload,
          })
        : await apiFetch<{ id: string }>("/api/posts", {
            method: "POST",
            body: { ...payload, productId: product.id },
          });
      router.push(`/posts/${saved.id}`);
      router.refresh();
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  const imageById = new Map(images.map((i) => [i.id, i]));
  const postImages = postImageIds
    .map((id) => imageById.get(id))
    .filter((i): i is ComposerImage => Boolean(i));
  const showEditor = Boolean(generation || draft || writeManually);

  function toggleImage(id: string) {
    setSelectedIds((ids) =>
      ids.includes(id)
        ? ids.filter((x) => x !== id)
        : ids.length >= MAX_AI_IMAGES
          ? ids
          : [...ids, id],
    );
  }

  const attrs = (generation?.detected_attributes ?? {}) as Attributes;
  const typeButton = (type: PostType, hint: string) => (
    <button
      type="button"
      onClick={() => setPostType(type)}
      aria-pressed={postType === type}
      className={`flex-1 rounded-lg border-2 p-3 text-left ${
        postType === type
          ? "border-neutral-900 dark:border-white"
          : "border-neutral-200 dark:border-neutral-800"
      }`}
    >
      <div className="font-bold">{POST_TYPE_LABELS[type]}</div>
      <div className="text-xs opacity-60">{hint}</div>
    </button>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* ---------------- left: inputs + editor ---------------- */}
      <div className="flex flex-col gap-5">
        <section className={`${cardClass} flex flex-col gap-4`}>
          <h2 className="font-bold">1. ประเภทโพสต์</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            {typeButton("sale", "ขายราคาตายตัว")}
            {typeButton("auction", "เปิดให้บิด มีเวลาปิด")}
          </div>

          {postType === "sale" ? (
            <label className={labelClass}>
              <span className={labelTextClass}>ราคาขาย (บาท) *</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                className={inputClass}
              />
            </label>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                <span className={labelTextClass}>ราคาเริ่มประมูล (บาท) *</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="0.01"
                  value={startingBid}
                  onChange={(e) => setStartingBid(e.target.value)}
                  className={inputClass}
                  placeholder="เช่น 100"
                />
              </label>
              <label className={labelClass}>
                <span className={labelTextClass}>
                  บิดขั้นต่ำครั้งละ (บาท) *
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="0.01"
                  value={bidIncrement}
                  onChange={(e) => setBidIncrement(e.target.value)}
                  className={inputClass}
                  placeholder="เช่น 20"
                />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                <span className={labelTextClass}>
                  วันเวลาปิดประมูล (เวลาไทย) *
                </span>
                <input
                  type="datetime-local"
                  value={endsAtLocal}
                  onChange={(e) => setEndsAtLocal(e.target.value)}
                  className={inputClass}
                />
                {parseBangkokLocal(endsAtLocal) && (
                  <span className="text-xs opacity-60">
                    จะแสดงในโพสต์ว่า: ปิดประมูล{" "}
                    {formatThaiDateTime(parseBangkokLocal(endsAtLocal)!)}
                  </span>
                )}
              </label>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeHashtags}
              onChange={(e) => setIncludeHashtags(e.target.checked)}
            />
            ใส่แฮชแท็ก (ค่าเริ่มต้น: ไม่ใส่)
          </label>

          {termsError && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              {termsError}
            </p>
          )}
        </section>

        <section className={`${cardClass} flex flex-col gap-3`}>
          <h2 className="font-bold">
            2. รูปที่ให้ AI ดู ({selectedIds.length}/{MAX_AI_IMAGES})
          </h2>
          <ul className="grid grid-cols-5 gap-2">
            {images.map((image) => {
              const selected = selectedIds.includes(image.id);
              return (
                <li key={image.id}>
                  <button
                    type="button"
                    onClick={() => toggleImage(image.id)}
                    aria-pressed={selected}
                    className={`relative block aspect-square w-full overflow-hidden rounded border-2 ${
                      selected
                        ? "border-neutral-900 dark:border-white"
                        : "border-transparent opacity-40"
                    }`}
                  >
                    {image.url && (
                      // eslint-disable-next-line @next/next/no-img-element -- signed URL
                      <img
                        src={image.url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={generate}
            disabled={pending || !terms}
            className={buttonPrimary}
          >
            {pending
              ? "AI กำลังดูรูปและเขียน… (อาจใช้เวลา 10–30 วินาที)"
              : generation
                ? "↻ สร้างใหม่ด้วย AI"
                : "✨ สร้างคำบรรยายด้วย AI"}
          </button>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          {!showEditor && (
            <button
              type="button"
              onClick={() => setWriteManually(true)}
              className="self-start text-sm underline opacity-70"
            >
              หรือเขียนเนื้อความเองโดยไม่ใช้ AI
            </button>
          )}
        </section>

        {showEditor && (
          <section className={`${cardClass} flex flex-col gap-3`}>
            <h2 className="font-bold">3. ตรวจและแก้ไขข้อความ</h2>

            {generation?.model === "mock" && (
              <p className="rounded bg-amber-100 p-2 text-sm text-amber-900">
                โหมดทดสอบ (OPENAI_MOCK): ข้อความนี้เป็นตัวอย่าง
                ไม่ได้วิเคราะห์รูปจริง
              </p>
            )}
            {generation && typeMismatch && (
              <p className="rounded bg-amber-100 p-2 text-sm text-amber-900">
                ร่างนี้เขียนสำหรับโพสต์แบบ “
                {POST_TYPE_LABELS[generation.post_type]}” แต่ตอนนี้เลือก “
                {POST_TYPE_LABELS[postType]}” อยู่ กด “สร้างใหม่” เพื่อให้ AI
                เขียนให้ตรงประเภท
              </p>
            )}

            {generation && (
              <details className="text-sm">
                <summary className="cursor-pointer font-medium">
                  สิ่งที่ AI เห็นในรูป
                </summary>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  {attrs.colors?.length ? (
                    <>
                      <dt className="opacity-60">สี</dt>
                      <dd>{attrs.colors.join(", ")}</dd>
                    </>
                  ) : null}
                  {attrs.pattern && (
                    <>
                      <dt className="opacity-60">ลาย</dt>
                      <dd>{attrs.pattern}</dd>
                    </>
                  )}
                  {attrs.graphic_description && (
                    <>
                      <dt className="opacity-60">กราฟิก</dt>
                      <dd>{attrs.graphic_description}</dd>
                    </>
                  )}
                  {attrs.style && (
                    <>
                      <dt className="opacity-60">สไตล์</dt>
                      <dd>{attrs.style}</dd>
                    </>
                  )}
                  {attrs.visible_text?.length ? (
                    <>
                      <dt className="opacity-60">ข้อความในรูป</dt>
                      <dd>{attrs.visible_text.join(", ")}</dd>
                    </>
                  ) : null}
                  {attrs.visible_condition_notes?.length ? (
                    <>
                      <dt className="opacity-60">สภาพที่เห็น</dt>
                      <dd>{attrs.visible_condition_notes.join(", ")}</dd>
                    </>
                  ) : null}
                </dl>
                <p className="mt-2">
                  <span className="opacity-60">คำบรรยาย: </span>
                  {generation.description_th}
                </p>
              </details>
            )}

            {attrs.uncertain?.length ? (
              <div className="rounded bg-sky-50 p-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
                <div className="font-medium">
                  AI ไม่แน่ใจ (จึงไม่ได้ใส่ในโพสต์):
                </div>
                <ul className="list-disc pl-5">
                  {attrs.uncertain.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <label className={labelClass}>
              <span className={labelTextClass}>
                เนื้อความโพสต์ (ไม่ต้องใส่ราคา/ขนาด ระบบใส่ให้เอง)
              </span>
              <textarea
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className={inputClass}
              />
            </label>
            {priceWarnings.length > 0 && (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                พบข้อความที่ดูเหมือนราคา: {priceWarnings.join(", ")} —
                ราคาจริงระบบใส่ให้แล้วด้านล่าง
                ควรลบออกจากเนื้อความเพื่อไม่ให้ขัดกัน
              </p>
            )}

            {includeHashtags && (
              <label className={labelClass}>
                <span className={labelTextClass}>
                  แฮชแท็ก (คั่นด้วยเว้นวรรค)
                </span>
                <input
                  value={hashtagText}
                  onChange={(e) => setHashtagText(e.target.value)}
                  className={inputClass}
                  placeholder="#เสื้อวินเทจ #vintage"
                />
              </label>
            )}
          </section>
        )}

        <section className={`${cardClass} flex flex-col gap-3`}>
          <h2 className="font-bold">
            4. รูปในโพสต์ ({postImageIds.length}/{MAX_POST_IMAGES})
          </h2>
          <p className="text-xs opacity-60">
            แตะรูปเพื่อเลือก/เอาออก ใช้ลูกศรเพื่อเรียงลำดับ
            รูปแรกจะเป็นรูปใหญ่ในโพสต์
          </p>
          <ol className="flex flex-col gap-2">
            {postImages.map((image, index) => (
              <li key={image.id} className="flex items-center gap-3">
                <span className="w-5 text-right text-sm opacity-60">
                  {index + 1}
                </span>
                <div className="h-14 w-14 overflow-hidden rounded bg-neutral-100 dark:bg-neutral-900">
                  {image.url && (
                    // eslint-disable-next-line @next/next/no-img-element -- signed URL
                    <img
                      src={image.url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => movePostImage(index, -1)}
                    className="rounded border border-neutral-300 px-2 py-1 text-xs disabled:opacity-30 dark:border-neutral-700"
                    aria-label="เลื่อนขึ้น"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === postImages.length - 1}
                    onClick={() => movePostImage(index, 1)}
                    className="rounded border border-neutral-300 px-2 py-1 text-xs disabled:opacity-30 dark:border-neutral-700"
                    aria-label="เลื่อนลง"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePostImage(image.id)}
                    className="rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700"
                  >
                    เอาออก
                  </button>
                </div>
              </li>
            ))}
          </ol>
          {images.some((i) => !postImageIds.includes(i.id)) && (
            <div className="flex flex-wrap gap-2">
              <span className="w-full text-xs opacity-60">
                ไม่ได้ใส่ในโพสต์:
              </span>
              {images
                .filter((i) => !postImageIds.includes(i.id))
                .map((image) => (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => togglePostImage(image.id)}
                    disabled={postImageIds.length >= MAX_POST_IMAGES}
                    className="h-14 w-14 overflow-hidden rounded opacity-50 hover:opacity-100 disabled:cursor-not-allowed"
                    aria-label="เพิ่มรูปนี้ในโพสต์"
                  >
                    {image.url && (
                      // eslint-disable-next-line @next/next/no-img-element -- signed URL
                      <img
                        src={image.url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </button>
                ))}
            </div>
          )}
        </section>

        {history.length > 1 && (
          <section className={`${cardClass} flex flex-col gap-2`}>
            <h2 className="font-bold">ประวัติการสร้าง</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {history.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => loadGeneration(g)}
                    className={`w-full rounded px-2 py-1 text-left ${
                      g.id === generation?.id
                        ? "bg-neutral-100 dark:bg-neutral-800"
                        : ""
                    }`}
                  >
                    {formatThaiDateTime(g.created_at)} ·{" "}
                    {POST_TYPE_LABELS[g.post_type]}
                    {g.model === "mock" ? " · ทดสอบ" : ""}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* ---------------- right: preview ---------------- */}
      <div className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start">
        <h2 className="font-bold">ตัวอย่างโพสต์</h2>
        {caption ? (
          <>
            <FacebookPreview
              caption={caption}
              postType={postType}
              imageUrls={postImages
                .map((i) => i.url)
                .filter((u): u is string => Boolean(u))}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={saveDraft}
                disabled={saving || !terms || postImageIds.length === 0}
                className={buttonPrimary}
              >
                {saving
                  ? "กำลังบันทึก…"
                  : draft
                    ? "บันทึกการแก้ไขร่าง"
                    : "บันทึกเป็นฉบับร่าง"}
              </button>
              <button
                type="button"
                className={buttonSecondary}
                onClick={async () => {
                  await navigator.clipboard.writeText(caption);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? "คัดลอกแล้ว ✓" : "คัดลอกแคปชัน"}
              </button>
            </div>
            {postImageIds.length === 0 && (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                เลือกรูปในโพสต์อย่างน้อย 1 รูป
              </p>
            )}
            {saveError && (
              <p role="alert" className="text-sm text-red-600">
                {saveError}
              </p>
            )}
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm opacity-60 dark:border-neutral-700">
            {terms
              ? "สร้างด้วย AI หรือเขียนเนื้อความเอง เพื่อดูตัวอย่าง"
              : "กรอกข้อมูลประเภทโพสต์ให้ครบเพื่อดูตัวอย่าง"}
          </p>
        )}
      </div>
    </div>
  );
}
