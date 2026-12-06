import { DisconnectPageButton } from "@/components/facebook/DisconnectPageButton";
import { buttonPrimary, cardClass } from "@/components/ui/styles";
import { isFacebookConfigured } from "@/lib/facebook/config";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";

export const metadata = { title: "เพจ Facebook · ChuayPost" };

const ERRORS: Record<string, string> = {
  state: "การเชื่อมต่อหมดอายุหรือไม่ปลอดภัย กรุณาลองใหม่",
  denied: "คุณยกเลิกการอนุญาตบน Facebook",
  no_pages:
    "ไม่พบเพจที่คุณมีสิทธิ์โพสต์ ตรวจสอบว่าเลือกเพจและอนุญาตสิทธิ์ครบตอนเชื่อมต่อ",
  exchange: "เชื่อมต่อกับ Facebook ไม่สำเร็จ กรุณาลองใหม่",
};

export default async function FacebookSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const { connected, error } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: pages } = await supabase
    .from("facebook_pages")
    .select("id, fb_page_id, page_name, is_active, created_at")
    .order("page_name");
  const configured = isFacebookConfigured();

  return (
    <section className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">เพจ Facebook</h1>

      {connected && (
        <p className="rounded bg-green-50 p-3 text-sm text-green-900 dark:bg-green-950 dark:text-green-200">
          เชื่อมต่อสำเร็จ {connected} เพจ
        </p>
      )}
      {error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {ERRORS[error] ?? "เกิดข้อผิดพลาด"}
        </p>
      )}

      {!configured ? (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          ยังไม่ได้ตั้งค่า Meta App (META_APP_ID / META_APP_SECRET) ในไฟล์
          .env.local จึงยังเชื่อมเพจไม่ได้
        </p>
      ) : (
        <div className={`${cardClass} flex flex-col gap-2`}>
          <p className="text-sm opacity-70">
            กดปุ่มด้านล่าง ระบบจะพาไปที่ Facebook ให้เลือกเพจที่จะให้ ChuayPost
            โพสต์แทน ระบบเก็บสิทธิ์เข้าถึงเพจแบบเข้ารหัส และไม่แสดงให้ใครเห็น
          </p>
          {/* Plain <a>: this is a server redirect, not a client-side page. */}
          <a
            href="/api/facebook/connect"
            className={`${buttonPrimary} self-start`}
          >
            {pages && pages.length > 0
              ? "เชื่อมเพจเพิ่ม / เชื่อมใหม่"
              : "เชื่อมต่อเพจ Facebook"}
          </a>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="font-bold">เพจที่เชื่อมแล้ว</h2>
        {!pages || pages.length === 0 ? (
          <p className="text-sm opacity-60">ยังไม่มี</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pages.map((page) => (
              <li
                key={page.id}
                className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="font-medium">{page.page_name}</div>
                  <div className="text-xs opacity-60">
                    Page ID: {page.fb_page_id}
                  </div>
                </div>
                <DisconnectPageButton pageId={page.id} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
