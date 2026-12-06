import { timingSafeEqual } from "node:crypto";
import { fail, ok } from "@/lib/api/http";
import { syncDuePosts } from "@/services/publishService";

export const runtime = "nodejs";
export const maxDuration = 60;

// GET /api/cron/sync-posts — called by Vercel Cron (see vercel.json).
// Vercel sends "Authorization: Bearer <CRON_SECRET>" automatically.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (
    !secret ||
    header.length !== expected.length ||
    !timingSafeEqual(Buffer.from(header), Buffer.from(expected))
  ) {
    return fail(401, "UNAUTHORIZED", "unauthorized");
  }
  return ok(await syncDuePosts());
}
