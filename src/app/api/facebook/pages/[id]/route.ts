import {
  fail,
  internalError,
  isUuid,
  notFound,
  ok,
  requireUser,
} from "@/lib/api/http";

// DELETE /api/facebook/pages/:id — disconnect a Page (deletes its stored token)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const { count } = await auth.supabase
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("facebook_page_id", id)
    .in("status", ["scheduled", "publishing"]);
  if ((count ?? 0) > 0) {
    return fail(
      409,
      "CONFLICT",
      "เพจนี้มีโพสต์ที่ตั้งเวลาไว้ กรุณายกเลิกการตั้งเวลาก่อนยกเลิกการเชื่อมเพจ",
    );
  }

  const { data, error } = await auth.supabase
    .from("facebook_pages")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) return internalError("facebook.pages.delete", error);
  if (!data || data.length === 0) return notFound();
  return ok({ id });
}
