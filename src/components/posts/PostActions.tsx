"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import {
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
} from "@/components/ui/styles";

export function PostActions({
  postId,
  editable,
  caption,
}: {
  postId: string;
  editable: boolean;
  caption: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/posts/${postId}`, { method: "DELETE" });
      router.replace("/posts");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "ลบไม่สำเร็จ");
      setPending(false);
      setConfirming(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {editable && (
          <Link href={`/posts/${postId}/edit`} className={buttonPrimary}>
            แก้ไขร่าง
          </Link>
        )}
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
        {editable &&
          (!confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className={buttonDanger}
            >
              ลบร่าง
            </button>
          ) : (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              ลบโพสต์ร่างนี้?
              <button
                type="button"
                disabled={pending}
                onClick={remove}
                className={buttonDanger}
              >
                {pending ? "กำลังลบ…" : "ยืนยันลบ"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className={buttonSecondary}
              >
                ยกเลิก
              </button>
            </span>
          ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
