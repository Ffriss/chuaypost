import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";

// Shared helpers for Route Handlers.
// Success: { data }   Failure: { error: { code, message, details? } }

export type ErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "NOT_CONFIGURED"
  | "INTERNAL_ERROR";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function fail(
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
) {
  return NextResponse.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status },
  );
}

export const notFound = () => fail(404, "NOT_FOUND", "ไม่พบข้อมูล");

// Logs the real error server-side, returns a generic message to the client.
export function internalError(context: string, error: unknown) {
  console.error(`[${context}]`, error);
  return fail(500, "INTERNAL_ERROR", "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่");
}

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** Returns the Supabase client + verified user, or a 401 response. */
export async function requireUser(): Promise<
  | { supabase: Supabase; userId: string; response?: never }
  | { response: NextResponse; supabase?: never; userId?: never }
> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { response: fail(401, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ") };
  }
  return { supabase, userId: user.id };
}

/** Parses the JSON body with a Zod schema, or returns a 400 response. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<
  | { data: z.infer<S>; response?: never }
  | { response: NextResponse; data?: never }
> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      response: fail(400, "VALIDATION_ERROR", "รูปแบบข้อมูลไม่ถูกต้อง"),
    };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      response: fail(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
        parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      ),
    };
  }
  return { data: parsed.data };
}

export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
