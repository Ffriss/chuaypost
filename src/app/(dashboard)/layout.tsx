import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getCurrentUser } from "@/lib/supabase/serverClient";

// Every page inside (dashboard) requires login. The middleware already
// redirects, but we check again here (defense in depth).
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-200 dark:border-neutral-800">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/products" className="text-lg font-bold">
            ChuayPost
          </Link>
          <Link href="/products" className="text-sm">
            สินค้า
          </Link>
          <Link href="/posts" className="text-sm">
            โพสต์
          </Link>
          <Link href="/settings/facebook" className="text-sm">
            เพจ Facebook
          </Link>
          <span className="ml-auto truncate text-sm opacity-60">
            {user.email}
          </span>
          <LogoutButton />
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
