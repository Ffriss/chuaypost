import { isUuid, notFound, ok, requireUser } from "@/lib/api/http";
import { syncScheduledPost } from "@/services/publishService";
import { publishErrorResponse } from "../../publishErrors";

// POST /api/posts/:id/sync — ask Facebook for the real status of a scheduled post
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { data: post } = await auth.supabase
    .from("posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!post) return notFound();
  try {
    return ok(await syncScheduledPost(auth.supabase, post));
  } catch (error) {
    return publishErrorResponse("posts.sync", error);
  }
}
