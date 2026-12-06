import { isUuid, notFound, ok, requireUser } from "@/lib/api/http";
import { cancelScheduled } from "@/services/publishService";
import { publishErrorResponse } from "../../publishErrors";

// POST /api/posts/:id/cancel — remove a scheduled post from Facebook, back to draft
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    return ok(await cancelScheduled(auth.supabase, auth.userId, id));
  } catch (error) {
    return publishErrorResponse("posts.cancel", error);
  }
}
