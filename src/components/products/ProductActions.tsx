"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
  type ProductStatus,
} from "@/lib/validation/product";
import {
  buttonDanger,
  buttonSecondary,
  inputClass,
} from "@/components/ui/styles";

// Status dropdown + edit link + delete (with an in-page confirmation step,
// because confirm() dialogs are unreliable/unfriendly).
export function ProductActions({
  productId,
  status,
}: {
  productId: string;
  status: ProductStatus;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState(status);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changeStatus(next: ProductStatus) {
    const previous = current;
    setCurrent(next);
    setError(null);
    try {
      await apiFetch(`/api/products/${productId}`, {
        method: "PATCH",
        body: { status: next },
      });
      router.refresh();
    } catch (e) {
      setCurrent(previous);
      setError(e instanceof ApiError ? e.message : "เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/products/${productId}`, { method: "DELETE" });
      router.replace("/products");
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
        <label className="flex items-center gap-2 text-sm">
          สถานะ
          <select
            value={current}
            onChange={(e) => changeStatus(e.target.value as ProductStatus)}
            className={`${inputClass} w-auto py-1`}
          >
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PRODUCT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <Link href={`/products/${productId}/edit`} className={buttonSecondary}>
          แก้ไขข้อมูล
        </Link>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={buttonDanger}
          >
            ลบสินค้า
          </button>
        ) : (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            ลบสินค้าและรูปทั้งหมด?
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
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
