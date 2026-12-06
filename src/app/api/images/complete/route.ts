import {
  fail,
  internalError,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import { detectImageMime, renderDisplayImage } from "@/lib/images/process";
import {
  MAX_IMAGES_PER_PRODUCT,
  displayPath,
  downloadObject,
  removeObjects,
  uploadObject,
} from "@/lib/images/storage";
import { NO_EDITS, completeUploadSchema } from "@/lib/validation/image";

export const runtime = "nodejs";

// POST /api/images/complete
// Step 2 of an upload: verify the uploaded file, build the display version
// with Sharp, and register it in product_images.
export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, completeUploadSchema);
  if (body.response) return body.response;
  const { productId, imageId, path } = body.data;

  // The path must be exactly the one we issued for this user/product/image.
  const expectedPrefix = `${auth.userId}/${productId}/original/${imageId}.`;
  if (!path.startsWith(expectedPrefix)) {
    return fail(400, "VALIDATION_ERROR", "ข้อมูลการอัปโหลดไม่ถูกต้อง");
  }

  const { data: product } = await auth.supabase
    .from("products")
    .select("id, product_images(id, is_main, sort_order)")
    .eq("id", productId)
    .maybeSingle();
  if (!product) return notFound();
  if (product.product_images.length >= MAX_IMAGES_PER_PRODUCT) {
    await removeObjects(auth.supabase, [path]);
    return fail(409, "CONFLICT", "จำนวนรูปเต็มแล้ว");
  }

  let original: Buffer;
  try {
    original = await downloadObject(auth.supabase, path);
  } catch {
    return fail(400, "VALIDATION_ERROR", "ไม่พบไฟล์ที่อัปโหลด กรุณาลองใหม่");
  }

  const mime = await detectImageMime(original);
  if (!mime) {
    await removeObjects(auth.supabase, [path]);
    return fail(400, "VALIDATION_ERROR", "ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ");
  }

  let display: Awaited<ReturnType<typeof renderDisplayImage>>;
  const newDisplayPath = displayPath(auth.userId, productId, imageId);
  try {
    display = await renderDisplayImage(original, NO_EDITS);
    await uploadObject(
      auth.supabase,
      newDisplayPath,
      display.buffer,
      "image/webp",
    );
  } catch (error) {
    await removeObjects(auth.supabase, [path]);
    return internalError("images.complete.render", error);
  }

  const hasMain = product.product_images.some((i) => i.is_main);
  const nextOrder =
    Math.max(-1, ...product.product_images.map((i) => i.sort_order)) + 1;

  const row = {
    id: imageId,
    product_id: productId,
    storage_path: newDisplayPath,
    original_path: path,
    mime_type: mime,
    width: display.width,
    height: display.height,
    size_bytes: display.size,
    sort_order: nextOrder,
    is_main: !hasMain, // first image becomes the main image
    edit_params: NO_EDITS,
  };
  let { data, error } = await auth.supabase
    .from("product_images")
    .insert(row)
    .select()
    .single();
  // Two uploads finishing at once may both try to be "main": retry as non-main.
  if (error?.code === "23505" && row.is_main) {
    ({ data, error } = await auth.supabase
      .from("product_images")
      .insert({ ...row, is_main: false })
      .select()
      .single());
  }
  if (error) {
    await removeObjects(auth.supabase, [path, newDisplayPath]);
    return internalError("images.complete.insert", error);
  }
  return ok(data, 201);
}
