import { isUuid, notFound, ok, parseBody, requireUser } from "@/lib/api/http";
import { scheduleSchema } from "@/lib/validation/post";
import { publishOrSchedule } from "@/services/publishService";
import { publishErrorResponse } from "../../publishErrors";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/posts/:id/schedule  { facebookPageId, scheduledAt } — Facebook publishes it at that time
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, scheduleSchema);
  if (body.response) return body.response;

  try {
    return ok(
      await publishOrSchedule(
        auth.supabase,
        auth.userId,
        id,
        body.data.facebookPageId,
        new Date(body.data.scheduledAt),
      ),
    );
  } catch (error) {
    return publishErrorResponse("posts.schedule", error);
  }
}
