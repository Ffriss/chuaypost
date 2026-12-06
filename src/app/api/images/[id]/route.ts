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
import { setMainSchema } from "@/lib/validation/image";
import { getOwnedImage, setMainImage } from "@/services/imageService";

type Params = { params: Promise<{ id: string }> };

// PATCH /api/images/:id  { isMain: true }
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, setMainSchema);
  if (body.response) return body.response;

  const image = await getOwnedImage(auth.supabase, id);
  if (!image) return notFound();

  try {
    await setMainImage(auth.supabase, image.product_id, image.id);
  } catch (error) {
    return internalError("images.setMain", error);
  }
  return ok({ id, is_main: true });
}

// DELETE /api/images/:id
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const image = await getOwnedImage(auth.supabase, id);
  if (!image) return notFound();

  const { error } = await auth.supabase
    .from("product_images")
    .delete()
    .eq("id", id);
  if (error?.code === "23503") {
    return fail(
      409,
      "CONFLICT",
      "รูปนี้ถูกใช้ในโพสต์ (รวมฉบับร่าง) จึงลบไม่ได้ ให้เอารูปออกจากโพสต์ก่อน",
    );
  }
  if (error) return internalError("images.delete", error);

  await removeObjects(auth.supabase, [image.storage_path, image.original_path]);

  // Keep a main image if any images remain.
  if (image.is_main) {
    const { data: next } = await auth.supabase
      .from("product_images")
      .select("id")
      .eq("product_id", image.product_id)
      .order("sort_order")
      .limit(1)
      .maybeSingle();
    if (next) {
      await setMainImage(auth.supabase, image.product_id, next.id).catch((e) =>
        console.error("[images.delete.promoteMain]", e),
      );
    }
  }
  return ok({ id });
}
