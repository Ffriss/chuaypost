import { isUuid, notFound, ok, parseBody, requireUser } from "@/lib/api/http";
import { publishSchema } from "@/lib/validation/post";
import { publishOrSchedule } from "@/services/publishService";
import { publishErrorResponse } from "../../publishErrors";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/posts/:id/publish  { facebookPageId } — publish now (also used to retry a failed post)
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, publishSchema);
  if (body.response) return body.response;

  try {
    return ok(
      await publishOrSchedule(
        auth.supabase,
        auth.userId,
        id,
        body.data.facebookPageId,
      ),
    );
  } catch (error) {
    return publishErrorResponse("posts.publish", error);
  }
}
