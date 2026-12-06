import type { NextRequest } from "next/server";
import {
  fail,
  internalError,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import {
  PRODUCT_STATUSES,
  createProductSchema,
  type ProductStatus,
} from "@/lib/validation/product";

const PAGE_SIZE = 20;

// GET /api/products?status=available&page=1
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const status = request.nextUrl.searchParams.get("status");
  const page = Math.max(
    1,
    Number(request.nextUrl.searchParams.get("page")) || 1,
  );
  if (status && !PRODUCT_STATUSES.includes(status as ProductStatus)) {
    return fail(400, "VALIDATION_ERROR", "สถานะไม่ถูกต้อง");
  }

  let query = auth.supabase
    .from("products")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status as ProductStatus);

  const { data, count, error } = await query;
  if (error) return internalError("products.list", error);
  return ok({ items: data, total: count ?? 0, page, pageSize: PAGE_SIZE });
}

// POST /api/products
export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const body = await parseBody(request, createProductSchema);
  if (body.response) return body.response;

  const { data, error } = await auth.supabase
    .from("products")
    .insert({ ...body.data, user_id: auth.userId }) // owner always from session
    .select()
    .single();
  if (error) return internalError("products.create", error);
  return ok(data, 201);
}
