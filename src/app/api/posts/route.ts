import type { NextRequest } from "next/server";
import {
  fail,
  internalError,
  ok,
  parseBody,
  requireUser,
} from "@/lib/api/http";
import {
  POST_STATUSES,
  createPostSchema,
  type PostStatus,
} from "@/lib/validation/post";
import { PostError, createDraft } from "@/services/postService";
import { postErrorResponse } from "./errors";

// GET /api/posts?status=draft&type=auction — newest first (max 100)
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const status = request.nextUrl.searchParams.get("status");
  const type = request.nextUrl.searchParams.get("type");
  if (status && !POST_STATUSES.includes(status as PostStatus)) {
    return fail(400, "VALIDATION_ERROR", "สถานะไม่ถูกต้อง");
  }
  if (type && type !== "sale" && type !== "auction") {
    return fail(400, "VALIDATION_ERROR", "ประเภทโพสต์ไม่ถูกต้อง");
  }

  let query = auth.supabase
    .from("posts")
    .select("*, products(id, name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) query = query.eq("status", status as PostStatus);
  if (type) query = query.eq("post_type", type as "sale" | "auction");

  const { data, error } = await query;
  if (error) return internalError("posts.list", error);
  return ok(data);
}

// POST /api/posts — save a new draft
export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const body = await parseBody(request, createPostSchema);
  if (body.response) return body.response;

  try {
    const post = await createDraft(auth.supabase, auth.userId, body.data);
    return ok(post, 201);
  } catch (error) {
    if (error instanceof PostError) return postErrorResponse(error);
    return internalError("posts.create", error);
  }
}
