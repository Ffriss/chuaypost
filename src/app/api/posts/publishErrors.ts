import { fail, internalError } from "@/lib/api/http";
import { PublishError } from "@/services/publishService";

const CODES = {
  400: "VALIDATION_ERROR",
  404: "NOT_FOUND",
  409: "CONFLICT",
  429: "RATE_LIMITED",
  502: "UPSTREAM_ERROR",
  503: "NOT_CONFIGURED",
} as const;

export function publishErrorResponse(context: string, error: unknown) {
  if (error instanceof PublishError) {
    return fail(error.status, CODES[error.status], error.message);
  }
  return internalError(context, error);
}
