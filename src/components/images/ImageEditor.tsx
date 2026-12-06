"use client";

import { useRef, useState, type PointerEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import {
  composeCrop,
  rotateEdit,
  type Crop,
  type EditState,
} from "@/lib/images/crop";
import { buttonPrimary, buttonSecondary } from "@/components/ui/styles";

type Props = {
  imageId: string;
  url: string;
  edits: EditState;
  onClose: () => void;
  onSaved: () => void;
};

// Basic editor: rotate and crop. No color filters, so the garment keeps its
// real colors. Every change is re-applied to the original on the server.
export function ImageEditor({ imageId, url, edits, onClose, onSaved }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [selection, setSelection] = useState<Crop | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pointer position as fractions of the displayed image.
  function toFraction(event: PointerEvent) {
    const rect = imgRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = toFraction(event);
    setSelection(null);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return;
    const p = toFraction(event);
    const s = start.current;
    setSelection({
      x: Math.min(s.x, p.x),
      y: Math.min(s.y, p.y),
      w: Math.abs(p.x - s.x),
      h: Math.abs(p.y - s.y),
    });
  }

  function onPointerUp() {
    start.current = null;
    setSelection((s) => (s && (s.w < 0.05 || s.h < 0.05) ? null : s));
  }

  async function save(next: EditState | "reset") {
    setPending(true);
    setError(null);
    try {
      if (next === "reset") {
        await apiFetch(`/api/images/${imageId}/reset`, { method: "POST" });
      } else {
        await apiFetch(`/api/images/${imageId}/edit`, {
          method: "POST",
          body: next,
        });
      }
      onSaved();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "บันทึกไม่สำเร็จ");
      setPending(false);
    }
  }

  const isEdited = edits.rotate !== 0 || edits.crop !== null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="แก้ไขรูป"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="flex max-h-full w-full max-w-2xl flex-col gap-3 overflow-auto rounded-lg bg-white p-4 dark:bg-neutral-900">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">แก้ไขรูป</h2>
          <button type="button" onClick={onClose} className="text-sm underline">
            ปิด
          </button>
        </div>
        <p className="text-sm opacity-70">
          ลากบนรูปเพื่อเลือกพื้นที่ครอป แล้วกด “ครอปตามที่เลือก” ·
          ไม่มีการปรับสี เพื่อให้สีเสื้อตรงกับของจริง
        </p>

        <div
          className="relative mx-auto w-fit cursor-crosshair touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
          <img
            ref={imgRef}
            src={url}
            alt="รูปที่กำลังแก้ไข"
            draggable={false}
            className="max-h-[60vh] max-w-full"
          />
          {selection && (
            <div
              className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
              style={{
                left: `${selection.x * 100}%`,
                top: `${selection.y * 100}%`,
                width: `${selection.w * 100}%`,
                height: `${selection.h * 100}%`,
              }}
            />
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => save(rotateEdit(edits, false))}
            className={buttonSecondary}
          >
            ↺ หมุนซ้าย
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => save(rotateEdit(edits, true))}
            className={buttonSecondary}
          >
            ↻ หมุนขวา
          </button>
          <button
            type="button"
            disabled={pending || !selection}
            onClick={() => selection && save(composeCrop(edits, selection))}
            className={buttonPrimary}
          >
            ครอปตามที่เลือก
          </button>
          <button
            type="button"
            disabled={pending || !isEdited}
            onClick={() => save("reset")}
            className={buttonSecondary}
          >
            คืนค่ารูปต้นฉบับ
          </button>
          {pending && <span className="self-center text-sm">กำลังบันทึก…</span>}
        </div>
      </div>
    </div>
  );
}
