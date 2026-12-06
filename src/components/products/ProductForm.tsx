"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api/client";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
  createProductSchema,
  type ProductStatus,
} from "@/lib/validation/product";
import {
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
  labelTextClass,
} from "@/components/ui/styles";

type ProductValues = {
  id?: string;
  name: string;
  price: number | null;
  chest: number | null;
  length: number | null;
  notes: string | null;
  status: ProductStatus;
};

const EMPTY: ProductValues = {
  name: "",
  price: null,
  chest: null,
  length: null,
  notes: null,
  status: "available",
};

export function ProductForm({ initial }: { initial?: ProductValues }) {
  const router = useRouter();
  const values = initial ?? EMPTY;
  const isEdit = Boolean(values.id);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError(null);

    const form = new FormData(event.currentTarget);
    const raw = Object.fromEntries(form.entries());

    // Same schema as the server: instant feedback here, real enforcement there.
    const parsed = createProductSchema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        fieldErrors[key] ??= issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setPending(true);
    try {
      const saved = await apiFetch<{ id: string }>(
        isEdit ? `/api/products/${values.id}` : "/api/products",
        { method: isEdit ? "PATCH" : "POST", body: parsed.data },
      );
      router.push(`/products/${saved.id}`);
      router.refresh();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "บันทึกไม่สำเร็จ");
      setPending(false);
    }
  }

  const field = (
    name: keyof ProductValues,
    label: string,
    input: React.ReactNode,
    hint?: string,
  ) => (
    <label className={labelClass}>
      <span className={labelTextClass}>{label}</span>
      {input}
      {hint && !errors[name] && (
        <span className="text-xs opacity-60">{hint}</span>
      )}
      {errors[name] && (
        <span className="text-sm text-red-600">{errors[name]}</span>
      )}
    </label>
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex max-w-xl flex-col gap-4"
    >
      {field(
        "name",
        "ชื่อสินค้า *",
        <input
          name="name"
          defaultValue={values.name}
          maxLength={200}
          className={inputClass}
          placeholder="เช่น เสื้อยืดวง Nirvana ผ้าบาง"
        />,
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {field(
          "price",
          "ราคาขาย (บาท)",
          <input
            name="price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            defaultValue={values.price ?? ""}
            className={inputClass}
          />,
          "เว้นว่างได้ ถ้าจะลงประมูล",
        )}
        {field(
          "chest",
          "รอบอก (นิ้ว)",
          <input
            name="chest"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.5"
            defaultValue={values.chest ?? ""}
            className={inputClass}
          />,
        )}
        {field(
          "length",
          "ความยาว (นิ้ว)",
          <input
            name="length"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.5"
            defaultValue={values.length ?? ""}
            className={inputClass}
          />,
        )}
      </div>

      {field(
        "notes",
        "หมายเหตุจากผู้ขาย",
        <textarea
          name="notes"
          rows={3}
          maxLength={2000}
          defaultValue={values.notes ?? ""}
          className={inputClass}
          placeholder="ข้อเท็จจริงที่รู้แน่นอน เช่น มีรูเล็กที่ชายเสื้อ, ป้ายผ้าขาด"
        />,
        "AI จะใช้ข้อมูลนี้เป็นข้อเท็จจริง ใส่เฉพาะสิ่งที่แน่ใจ",
      )}

      {field(
        "status",
        "สถานะ",
        <select
          name="status"
          defaultValue={values.status}
          className={inputClass}
        >
          {PRODUCT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PRODUCT_STATUS_LABELS[s]}
            </option>
          ))}
        </select>,
      )}

      {formError && (
        <p role="alert" className="text-sm text-red-600">
          {formError}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={buttonPrimary}>
          {pending ? "กำลังบันทึก…" : isEdit ? "บันทึกการแก้ไข" : "สร้างสินค้า"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className={buttonSecondary}
        >
          ยกเลิก
        </button>
      </div>
    </form>
  );
}
