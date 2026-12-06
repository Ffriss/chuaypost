import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { title: "เข้าสู่ระบบ · ChuayPost" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <div>
        <h1 className="text-3xl font-bold">ChuayPost</h1>
        <p className="opacity-70">ผู้ช่วยสร้างโพสต์ขายเสื้อผ้าวินเทจด้วย AI</p>
      </div>
      <LoginForm
        initialError={
          error === "confirm_failed"
            ? "ลิงก์ยืนยันอีเมลไม่ถูกต้องหรือหมดอายุ"
            : undefined
        }
      />
    </main>
  );
}
