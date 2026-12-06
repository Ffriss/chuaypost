import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { STATE_COOKIE, redirectUri } from "@/lib/facebook/config";
import { getCurrentUser } from "@/lib/supabase/serverClient";
import { connectPagesFromCode } from "@/services/facebookPageService";

const sameState = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// GET /api/facebook/callback — Facebook redirects here after the user approves.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const settings = new URL("/settings/facebook", origin);
  const done = (params: Record<string, string>) => {
    for (const [k, v] of Object.entries(params))
      settings.searchParams.set(k, v);
    const response = NextResponse.redirect(settings);
    response.cookies.delete({
      name: STATE_COOKIE,
      path: "/api/facebook/callback",
    });
    return response;
  };

  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin));

  const state = searchParams.get("state") ?? "";
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  if (!expected || !sameState(state, expected)) {
    return done({ error: "state" });
  }
  if (searchParams.get("error")) return done({ error: "denied" });

  const code = searchParams.get("code");
  if (!code) return done({ error: "denied" });

  try {
    const count = await connectPagesFromCode(
      user.id,
      code,
      redirectUri(origin),
    );
    return done(
      count > 0 ? { connected: String(count) } : { error: "no_pages" },
    );
  } catch (error) {
    console.error(
      "[facebook.callback]",
      error instanceof Error ? error.message : error,
    );
    return done({ error: "exchange" });
  }
}
