import {
  fail,
  internalError,
  isUuid,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import { removeObjects } from "@/lib/images/storage";
import { updateProductSchema } from "@/lib/validation/product";

type Params = { params: Promise<{ id: string }> };

// GET /api/products/:id — product + images + latest AI generation
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { data, error } = await auth.supabase
    .from("products")
    .select("*, product_images(*)")
    .eq("id", id)
    .maybeSingle();
  if (error) return internalError("products.get", error);
  if (!data) return notFound(); // also when it belongs to someone else (RLS)

  const { data: latest } = await auth.supabase
    .from("ai_generations")
    .select("*")
    .eq("product_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return ok({ ...data, latest_generation: latest ?? null });
}

// PATCH /api/products/:id — edit fields and/or status
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const body = await parseBody(request, updateProductSchema);
  if (body.response) return body.response;

  const { data, error } = await auth.supabase
    .from("products")
    .update(body.data)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) return internalError("products.update", error);
  if (!data) return notFound();
  return ok(data);
}

// DELETE /api/products/:id
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { data: product } = await auth.supabase
    .from("products")
    .select("id, product_images(storage_path, original_path)")
    .eq("id", id)
    .maybeSingle();
  if (!product) return notFound();

  // Products with posts are kept for history: archive instead of delete.
  const { count } = await auth.supabase
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("product_id", id);
  if ((count ?? 0) > 0) {
    return fail(
      409,
      "CONFLICT",
      "สินค้านี้มีโพสต์อยู่ (รวมฉบับร่าง) จึงลบไม่ได้ ให้ลบโพสต์ร่างก่อน หรือเปลี่ยนสถานะเป็น “เก็บถาวร” แทน",
    );
  }

  const { error } = await auth.supabase.from("products").delete().eq("id", id);
  if (error) return internalError("products.delete", error);

  // Image rows were removed by ON DELETE CASCADE; now remove the files.
  await removeObjects(
    auth.supabase,
    product.product_images.flatMap((i) => [i.storage_path, i.original_path]),
  );
  return ok({ id });
}
