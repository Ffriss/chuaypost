import { randomUUID } from "node:crypto";
import {
  fail,
  internalError,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import {
  ALLOWED_IMAGE_TYPES,
  IMAGE_BUCKET,
  MAX_IMAGES_PER_PRODUCT,
  originalPath,
} from "@/lib/images/storage";
import { uploadUrlSchema } from "@/lib/validation/image";

export const runtime = "nodejs";

// POST /api/images/upload-url
// Step 1 of an upload: returns a short-lived signed URL so the browser can
// upload straight to Supabase Storage (bypassing Vercel's 4.5 MB body limit).
export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, uploadUrlSchema);
  if (body.response) return body.response;
  const { productId, mimeType } = body.data;

  const { data: product } = await auth.supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .maybeSingle();
  if (!product) return notFound();

  const { count } = await auth.supabase
    .from("product_images")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);
  if ((count ?? 0) >= MAX_IMAGES_PER_PRODUCT) {
    return fail(
      409,
      "CONFLICT",
      `สินค้าหนึ่งชิ้นมีรูปได้สูงสุด ${MAX_IMAGES_PER_PRODUCT} รูป`,
    );
  }

  const imageId = randomUUID();
  const path = originalPath(
    auth.userId,
    productId,
    imageId,
    ALLOWED_IMAGE_TYPES[mimeType],
  );
  const { data, error } = await auth.supabase.storage
    .from(IMAGE_BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data) return internalError("images.uploadUrl", error);

  return ok({ imageId, path: data.path, token: data.token });
}
