"use client";

import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browserClient";

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await createSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="text-sm underline opacity-70"
    >
      ออกจากระบบ
    </button>
  );
}
