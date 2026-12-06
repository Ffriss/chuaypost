"use client";

import { buttonPrimary } from "@/components/ui/styles";

// Shown when a dashboard page throws. Details stay in the server logs.
export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <section className="flex flex-col items-start gap-3 py-10">
      <h1 className="text-xl font-bold">เกิดข้อผิดพลาด</h1>
      <p className="opacity-70">โหลดหน้านี้ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>
      <button type="button" onClick={reset} className={buttonPrimary}>
        ลองใหม่
      </button>
    </section>
  );
}
