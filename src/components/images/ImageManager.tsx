"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { EditState } from "@/lib/images/crop";
import { createSupabaseBrowserClient } from "@/lib/supabase/browserClient";
import { ImageEditor } from "@/components/images/ImageEditor";
import { buttonPrimary, buttonSmall } from "@/components/ui/styles";

export type ManagedImage = {
  id: string;
  url: string | null;
  is_main: boolean;
  edits: EditState;
};

const MAX_IMAGES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export function ImageManager({
  productId,
  images,
}: {
  productId: string;
  images: ManagedImage[];
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [editing, setEditing] = useState<ManagedImage | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(label);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่",
      );
    } finally {
      setBusy(null);
    }
  }

  async function uploadFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const room = MAX_IMAGES - images.length;
    if (files.length > room) {
      setError(`เพิ่มได้อีก ${room} รูป (สูงสุด ${MAX_IMAGES} รูปต่อสินค้า)`);
      return;
    }
    const bad = files.find(
      (f) => !TYPES.includes(f.type) || f.size > MAX_BYTES,
    );
    if (bad) {
      setError(`“${bad.name}” ต้องเป็น JPG/PNG/WebP และไม่เกิน 10 MB`);
      return;
    }

    const supabase = createSupabaseBrowserClient();
    await run("upload", async () => {
      for (const [i, file] of files.entries()) {
        setBusy(`กำลังอัปโหลด ${i + 1}/${files.length}…`);
        // 1) ask our API for a signed upload URL
        const ticket = await apiFetch<{
          imageId: string;
          path: string;
          token: string;
        }>("/api/images/upload-url", {
          method: "POST",
          body: { productId, mimeType: file.type, size: file.size },
        });
        // 2) upload the file straight to Supabase Storage
        const { error } = await supabase.storage
          .from("product-images")
          .uploadToSignedUrl(ticket.path, ticket.token, file, {
            contentType: file.type,
          });
        if (error) throw new ApiError("อัปโหลดไฟล์ไม่สำเร็จ", 500);
        // 3) tell our API to process and register it
        await apiFetch("/api/images/complete", {
          method: "POST",
          body: { productId, imageId: ticket.imageId, path: ticket.path },
        });
      }
    });
  }

  function move(index: number, delta: -1 | 1) {
    const order = images.map((i) => i.id);
    const target = index + delta;
    [order[index], order[target]] = [order[target], order[index]];
    run("reorder", () =>
      apiFetch(`/api/products/${productId}/images/reorder`, {
        method: "POST",
        body: { imageIds: order },
      }),
    );
  }

  const current = preview !== null ? images[preview] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={Boolean(busy) || images.length >= MAX_IMAGES}
          onClick={() => fileInput.current?.click()}
          className={buttonPrimary}
        >
          + อัปโหลดรูป
        </button>
        <span className="text-sm opacity-60">
          {images.length}/{MAX_IMAGES} รูป · JPG, PNG, WebP ไม่เกิน 10 MB
        </span>
        {busy && (
          <span className="text-sm">
            {busy.startsWith("กำลัง") ? busy : "กำลังดำเนินการ…"}
          </span>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={TYPES.join(",")}
          multiple
          hidden
          onChange={uploadFiles}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {images.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-300 py-10 text-center text-sm opacity-60 dark:border-neutral-700">
          ยังไม่มีรูป รูปแรกที่อัปโหลดจะเป็นรูปหลัก
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.id}
              className={`flex flex-col gap-2 rounded-lg border p-2 ${
                image.is_main
                  ? "border-neutral-900 dark:border-white"
                  : "border-neutral-200 dark:border-neutral-800"
              }`}
            >
              <button
                type="button"
                onClick={() => setPreview(index)}
                className="relative aspect-square overflow-hidden rounded bg-neutral-100 dark:bg-neutral-900"
                aria-label={`ดูรูปที่ ${index + 1}`}
              >
                {image.url && (
                  // eslint-disable-next-line @next/next/no-img-element -- signed URL
                  <img
                    src={image.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
                {image.is_main && (
                  <span className="absolute top-1 left-1 rounded bg-neutral-900 px-1.5 py-0.5 text-xs text-white">
                    รูปหลัก
                  </span>
                )}
              </button>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  className={buttonSmall}
                  disabled={Boolean(busy) || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label="เลื่อนไปก่อนหน้า"
                >
                  ←
                </button>
                <button
                  type="button"
                  className={buttonSmall}
                  disabled={Boolean(busy) || index === images.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label="เลื่อนไปถัดไป"
                >
                  →
                </button>
                {!image.is_main && (
                  <button
                    type="button"
                    className={buttonSmall}
                    disabled={Boolean(busy)}
                    onClick={() =>
                      run("main", () =>
                        apiFetch(`/api/images/${image.id}`, {
                          method: "PATCH",
                          body: { isMain: true },
                        }),
                      )
                    }
                  >
                    ตั้งเป็นรูปหลัก
                  </button>
                )}
                <button
                  type="button"
                  className={buttonSmall}
                  disabled={Boolean(busy) || !image.url}
                  onClick={() => setEditing(image)}
                >
                  แก้ไข
                </button>
                {confirmDelete === image.id ? (
                  <button
                    type="button"
                    className={`${buttonSmall} border-red-400 text-red-700`}
                    disabled={Boolean(busy)}
                    onClick={() => {
                      setConfirmDelete(null);
                      run("delete", () =>
                        apiFetch(`/api/images/${image.id}`, {
                          method: "DELETE",
                        }),
                      );
                    }}
                  >
                    ยืนยันลบ
                  </button>
                ) : (
                  <button
                    type="button"
                    className={buttonSmall}
                    disabled={Boolean(busy)}
                    onClick={() => setConfirmDelete(image.id)}
                  >
                    ลบ
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {current?.url && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ดูรูป"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-4"
          onClick={() => setPreview(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
          <img
            src={current.url}
            alt={`รูปที่ ${preview! + 1}`}
            className="max-h-[80vh] max-w-full object-contain"
          />
          <div
            className="flex items-center gap-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={preview === 0}
              onClick={() => setPreview(preview! - 1)}
              className="px-3 py-1 disabled:opacity-30"
            >
              ← ก่อนหน้า
            </button>
            <span className="text-sm">
              {preview! + 1} / {images.length}
            </span>
            <button
              type="button"
              disabled={preview === images.length - 1}
              onClick={() => setPreview(preview! + 1)}
              className="px-3 py-1 disabled:opacity-30"
            >
              ถัดไป →
            </button>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="px-3 py-1 underline"
            >
              ปิด
            </button>
          </div>
        </div>
      )}

      {editing?.url && (
        <ImageEditor
          imageId={editing.id}
          url={editing.url}
          edits={editing.edits}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
