"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import { buttonDanger, buttonSecondary } from "@/components/ui/styles";

export function DisconnectPageButton({ pageId }: { pageId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function disconnect() {
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/facebook/pages/${pageId}`, { method: "DELETE" });
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "ยกเลิกการเชื่อมไม่สำเร็จ");
      setPending(false);
      setConfirming(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={buttonSecondary}
        >
          ยกเลิกการเชื่อม
        </button>
      ) : (
        <span className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={disconnect}
            className={buttonDanger}
          >
            {pending ? "กำลังยกเลิก…" : "ยืนยัน"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className={buttonSecondary}
          >
            ไม่ใช่
          </button>
        </span>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
