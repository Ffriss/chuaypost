import {
  internalError,
  isUuid,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import { editParamsSchema } from "@/lib/validation/image";
import { applyEdits, getOwnedImage } from "@/services/imageService";

export const runtime = "nodejs";

// POST /api/images/:id/edit  { rotate: 0|90|180|270, crop: {x,y,w,h} | null }
// The params describe the FULL edit relative to the original (not a delta),
// so applying them twice gives the same result.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, editParamsSchema);
  if (body.response) return body.response;

  const image = await getOwnedImage(auth.supabase, id);
  if (!image) return notFound();

  try {
    const updated = await applyEdits(
      auth.supabase,
      auth.userId,
      image,
      body.data,
    );
    return ok(updated);
  } catch (error) {
    return internalError("images.edit", error);
  }
}
