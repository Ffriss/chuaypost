import type { NextRequest } from "next/server";
import {
  internalError,
  isUuid,
  notFound,
  ok,
  requireUser,
} from "@/lib/api/http";

// GET /api/ai/generations?productId=... — newest first (max 20)
export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId") ?? "";
  if (!isUuid(productId)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { data, error } = await auth.supabase
    .from("ai_generations")
    .select("*")
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return internalError("ai.generations", error);
  return ok(data);
}
