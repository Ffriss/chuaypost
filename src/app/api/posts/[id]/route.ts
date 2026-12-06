import {
  internalError,
  isUuid,
  notFound,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import { updatePostSchema } from "@/lib/validation/post";
import {
  PostError,
  deleteDraft,
  getPostPreview,
  updateDraft,
} from "@/services/postService";
import { postErrorResponse } from "../errors";

type Params = { params: Promise<{ id: string }> };

// GET /api/posts/:id — the post exactly as it would be published:
// final caption, images in order, and any problems that would block publishing.
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const preview = await getPostPreview(auth.supabase, id);
  return preview ? ok(preview) : notFound();
}

// PATCH /api/posts/:id — edit a draft (or a failed post, which becomes a draft again)
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, updatePostSchema);
  if (body.response) return body.response;

  try {
    return ok(await updateDraft(auth.supabase, id, body.data));
  } catch (error) {
    if (error instanceof PostError) return postErrorResponse(error);
    return internalError("posts.update", error);
  }
}

// DELETE /api/posts/:id — only drafts and failed posts
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  try {
    await deleteDraft(auth.supabase, id);
    return ok({ id });
  } catch (error) {
    if (error instanceof PostError) return postErrorResponse(error);
    return internalError("posts.delete", error);
  }
}
