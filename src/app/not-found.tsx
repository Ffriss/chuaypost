import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-start justify-center gap-3 px-6">
      <h1 className="text-xl font-bold">ไม่พบหน้านี้</h1>
      <p className="opacity-70">
        ข้อมูลอาจถูกลบไปแล้ว หรือคุณไม่มีสิทธิ์เข้าถึง
      </p>
      <Link href="/products" className="underline">
        กลับไปหน้าสินค้า
      </Link>
    </main>
  );
}
