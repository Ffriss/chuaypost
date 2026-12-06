import { internalError, ok, requireUser } from "@/lib/api/http";

// GET /api/facebook/pages — connected Pages (never includes tokens)
export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { data, error } = await auth.supabase
    .from("facebook_pages")
    .select("id, fb_page_id, page_name, is_active, created_at")
    .order("page_name");
  if (error) return internalError("facebook.pages", error);
  return ok(data);
}
