import "server-only";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { facebookConfig } from "@/lib/facebook/config";
import { graphGet } from "@/lib/facebook/graphClient";
import { createSupabaseAdminClient } from "@/lib/supabase/adminClient";

type AccountsResponse = {
  data?: {
    id: string;
    name: string;
    access_token?: string;
    tasks?: string[];
  }[];
};

/**
 * OAuth code → short-lived user token → long-lived user token → Page tokens.
 * Page tokens obtained from a long-lived user token do not expire (until the
 * user changes password / removes the app). Tokens are encrypted before saving.
 */
export async function connectPagesFromCode(
  userId: string,
  code: string,
  redirect: string,
) {
  const { appId, appSecret } = facebookConfig();

  const short = await graphGet<{ access_token?: string }>(
    "oauth/access_token",
    {
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirect,
      code,
    },
  );
  if (!short.access_token) throw new Error("no user access token");

  const long = await graphGet<{ access_token?: string }>("oauth/access_token", {
    grant_type: "fb_exchange_token",
    client_id: appId,
    client_secret: appSecret,
    fb_exchange_token: short.access_token,
  });
  const userToken = long.access_token ?? short.access_token;

  const accounts = await graphGet<AccountsResponse>("me/accounts", {
    fields: "id,name,access_token,tasks",
    limit: 100,
    access_token: userToken,
  });

  // Keep Pages where this user is allowed to create content.
  const pages = (accounts.data ?? []).filter(
    (p) => p.access_token && (!p.tasks || p.tasks.includes("CREATE_CONTENT")),
  );
  if (pages.length === 0) return 0;

  // facebook_pages has no INSERT/UPDATE policy for users: only the server
  // (service role) writes tokens. user_id comes from the verified session.
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("facebook_pages").upsert(
    pages.map((p) => ({
      user_id: userId,
      fb_page_id: p.id,
      page_name: p.name,
      access_token_encrypted: encryptSecret(p.access_token!),
      token_expires_at: null,
      is_active: true,
    })),
    { onConflict: "user_id,fb_page_id" },
  );
  if (error) throw error;
  return pages.length;
}

/** Decrypted Page token for a page the user owns, or null. Server-only. */
export async function getPageCredentials(userId: string, pageId: string) {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("facebook_pages")
    .select("id, fb_page_id, page_name, access_token_encrypted, is_active")
    .eq("id", pageId)
    .eq("user_id", userId) // ownership enforced explicitly: admin bypasses RLS
    .maybeSingle();
  if (!data || !data.is_active) return null;
  return {
    id: data.id,
    fbPageId: data.fb_page_id,
    pageName: data.page_name,
    accessToken: decryptSecret(data.access_token_encrypted),
  };
}
