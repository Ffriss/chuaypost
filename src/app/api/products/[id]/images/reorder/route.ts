import {
  fail,
  internalError,
  isUuid,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import { reorderSchema } from "@/lib/validation/image";

// POST /api/products/:id/images/reorder  { imageIds: [...] in the new order }
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, reorderSchema);
  if (body.response) return body.response;

  const { data: images } = await auth.supabase
    .from("product_images")
    .select("id")
    .eq("product_id", id);
  if (!images || images.length === 0) return notFound();

  // Must be exactly this product's images, each once.
  const existing = new Set(images.map((i) => i.id));
  const requested = new Set(body.data.imageIds);
  if (
    requested.size !== body.data.imageIds.length ||
    requested.size !== existing.size ||
    [...requested].some((i) => !existing.has(i))
  ) {
    return fail(400, "VALIDATION_ERROR", "รายการรูปไม่ตรงกับสินค้า");
  }

  for (const [index, imageId] of body.data.imageIds.entries()) {
    const { error } = await auth.supabase
      .from("product_images")
      .update({ sort_order: index })
      .eq("id", imageId);
    if (error) return internalError("images.reorder", error);
  }
  return ok({ imageIds: body.data.imageIds });
}
