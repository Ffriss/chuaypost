"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatThaiDateTime, parseBangkokLocal } from "@/lib/datetime";
import type { PostStatus } from "@/lib/validation/post";
import {
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
  cardClass,
  inputClass,
} from "@/components/ui/styles";

type Page = { id: string; page_name: string };

export function PublishPanel({
  postId,
  status,
  pages,
  currentPageId,
  fbPostId,
  scheduledAt,
  auctionEndsAt,
  blocked,
}: {
  postId: string;
  status: PostStatus;
  pages: Page[];
  currentPageId: string | null;
  fbPostId: string | null;
  scheduledAt: string | null;
  auctionEndsAt: string | null;
  blocked: boolean; // there are issues to fix first
}) {
  const router = useRouter();
  const [pageId, setPageId] = useState(currentPageId ?? pages[0]?.id ?? "");
  const [when, setWhen] = useState("");
  const [confirming, setConfirming] = useState<"now" | "schedule" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(path: string, body?: unknown) {
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/posts/${postId}/${path}`, { method: "POST", body });
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "ไม่สำเร็จ กรุณาลองใหม่");
      router.refresh();
    } finally {
      setPending(false);
      setConfirming(null);
    }
  }

  const pageName = pages.find((p) => p.id === pageId)?.page_name ?? "";
  const scheduledDate = parseBangkokLocal(when);

  if (status === "published") {
    return (
      <div className={`${cardClass} flex flex-col gap-2`}>
        <h2 className="font-bold">โพสต์ลง Facebook แล้ว ✓</h2>
        {fbPostId && (
          <a
            href={`https://www.facebook.com/${fbPostId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm underline"
          >
            เปิดโพสต์บน Facebook
          </a>
        )}
      </div>
    );
  }

  if (status === "scheduled" || status === "publishing") {
    return (
      <div className={`${cardClass} flex flex-col gap-2`}>
        <h2 className="font-bold">
          {status === "scheduled" ? "ตั้งเวลาโพสต์ไว้แล้ว" : "กำลังโพสต์…"}
        </h2>
        {scheduledAt && status === "scheduled" && (
          <p className="text-sm">
            Facebook จะโพสต์ให้อัตโนมัติเมื่อ {formatThaiDateTime(scheduledAt)}
          </p>
        )}
        {status === "scheduled" && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => call("sync")}
              className={buttonSecondary}
            >
              ตรวจสถานะจาก Facebook
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => call("cancel")}
              className={buttonDanger}
            >
              ยกเลิกการตั้งเวลา
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    );
  }

  // draft or failed
  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <h2 className="font-bold">
        {status === "failed" ? "ลองโพสต์ใหม่" : "โพสต์ลง Facebook"}
      </h2>

      {pages.length === 0 ? (
        <p className="text-sm">
          ยังไม่ได้เชื่อมเพจ —{" "}
          <Link href="/settings/facebook" className="underline">
            ไปที่หน้าตั้งค่าเพจ
          </Link>
        </p>
      ) : (
        <>
          <label className="flex flex-col gap-1 text-sm">
            เพจ
            <select
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              className={inputClass}
            >
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.page_name}
                </option>
              ))}
            </select>
          </label>

          {blocked && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              แก้ปัญหาที่แจ้งไว้ด้านบนก่อน จึงจะโพสต์ได้
            </p>
          )}

          {confirming === "now" ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              โพสต์ลงเพจ “{pageName}” ตอนนี้เลย?
              <button
                type="button"
                disabled={pending}
                onClick={() => call("publish", { facebookPageId: pageId })}
                className={buttonPrimary}
              >
                {pending ? "กำลังโพสต์…" : "ยืนยันโพสต์"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => setConfirming(null)}
                className={buttonSecondary}
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={pending || blocked || !pageId}
              onClick={() => setConfirming("now")}
              className={`${buttonPrimary} self-start`}
            >
              โพสต์ทันที
            </button>
          )}

          <div className="flex flex-col gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
            <label className="flex flex-col gap-1 text-sm">
              หรือตั้งเวลาโพสต์ (เวลาไทย, 10 นาที – 30 วันจากนี้
              {auctionEndsAt ? ", ต้องก่อนเวลาปิดประมูล" : ""})
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                className={inputClass}
              />
            </label>
            {confirming === "schedule" && scheduledDate ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                ตั้งเวลาโพสต์ลง “{pageName}” {formatThaiDateTime(scheduledDate)}
                ?
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    call("schedule", {
                      facebookPageId: pageId,
                      scheduledAt: scheduledDate.toISOString(),
                    })
                  }
                  className={buttonPrimary}
                >
                  {pending ? "กำลังตั้งเวลา…" : "ยืนยันตั้งเวลา"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirming(null)}
                  className={buttonSecondary}
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={pending || blocked || !pageId || !scheduledDate}
                onClick={() => setConfirming("schedule")}
                className={`${buttonSecondary} self-start`}
              >
                ตั้งเวลาโพสต์
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
