import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { fail, requireUser } from "@/lib/api/http";
import {
  FACEBOOK_SCOPES,
  facebookConfig,
  isFacebookConfigured,
  redirectUri,
  STATE_COOKIE,
} from "@/lib/facebook/config";

// GET /api/facebook/connect — start "Login with Facebook" to pick Pages.
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  if (!isFacebookConfigured()) {
    return fail(
      503,
      "NOT_CONFIGURED",
      "ยังไม่ได้ตั้งค่า META_APP_ID / META_APP_SECRET",
    );
  }

  const { appId, dialogUrl } = facebookConfig();
  // Random state, remembered in an HttpOnly cookie and checked on callback,
  // so another site cannot complete an OAuth flow in the user's name (CSRF).
  const state = randomBytes(32).toString("hex");

  const url = new URL(dialogUrl);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri(request.nextUrl.origin));
  url.searchParams.set("state", state);
  url.searchParams.set("response_type", "code");
  // Facebook Login for Business uses a "configuration" (created in the Meta
  // dashboard) that lists the permissions; otherwise ask for scopes directly.
  const configId = process.env.META_LOGIN_CONFIG_ID;
  if (configId) {
    url.searchParams.set("config_id", configId);
  } else {
    url.searchParams.set("scope", FACEBOOK_SCOPES.join(","));
  }

  const response = NextResponse.redirect(url);
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // must survive the top-level redirect back from Facebook
    path: "/api/facebook/callback",
    maxAge: 10 * 60,
  });
  return response;
}
