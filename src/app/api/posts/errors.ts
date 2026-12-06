import { fail } from "@/lib/api/http";
import type { PostError } from "@/services/postService";

export function postErrorResponse(error: PostError) {
  const code =
    error.status === 409
      ? "CONFLICT"
      : error.status === 404
        ? "NOT_FOUND"
        : "VALIDATION_ERROR";
  return fail(error.status, code, error.message);
}
