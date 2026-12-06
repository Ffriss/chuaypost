import "server-only";

export const FACEBOOK_SCOPES = [
  "pages_show_list",
  "pages_manage_posts",
  "pages_read_engagement",
];

export class FacebookNotConfiguredError extends Error {}

/**
 * Meta app settings. The base URLs can be pointed at a local fake Graph server
 * for testing, but only outside production.
 */
export function facebookConfig() {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) {
    throw new FacebookNotConfiguredError(
      "META_APP_ID / META_APP_SECRET not set",
    );
  }
  const isProd = process.env.NODE_ENV === "production";
  const version = process.env.META_GRAPH_API_VERSION || "v23.0";
  const graphBase =
    (!isProd && process.env.FACEBOOK_GRAPH_BASE_URL) ||
    "https://graph.facebook.com";
  const dialogBase =
    (!isProd && process.env.FACEBOOK_DIALOG_BASE_URL) ||
    "https://www.facebook.com";
  return {
    appId,
    appSecret,
    version,
    graphUrl: `${graphBase}/${version}`,
    dialogUrl: `${dialogBase}/${version}/dialog/oauth`,
  };
}

export function isFacebookConfigured() {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

/** Must exactly match a "Valid OAuth Redirect URI" in the Meta app settings. */
export function redirectUri(requestOrigin: string) {
  const base = process.env.APP_URL || requestOrigin;
  return `${base.replace(/\/$/, "")}/api/facebook/callback`;
}

export const STATE_COOKIE = "fb_oauth_state";
