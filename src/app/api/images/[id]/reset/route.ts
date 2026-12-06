import {
  internalError,
  isUuid,
  notFound,
  ok,
  requireUser,
} from "@/lib/api/http";
import { NO_EDITS } from "@/lib/validation/image";
import { applyEdits, getOwnedImage } from "@/services/imageService";

export const runtime = "nodejs";

// POST /api/images/:id/reset — rebuild the display image from the original.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const image = await getOwnedImage(auth.supabase, id);
  if (!image) return notFound();

  try {
    return ok(await applyEdits(auth.supabase, auth.userId, image, NO_EDITS));
  } catch (error) {
    return internalError("images.reset", error);
  }
}
