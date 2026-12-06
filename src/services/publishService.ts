import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import {
  FacebookApiError,
  graphDelete,
  graphGet,
  graphPost,
  uploadUnpublishedPhoto,
} from "@/lib/facebook/graphClient";
import { FacebookNotConfiguredError } from "@/lib/facebook/config";
import { renderFacebookImage } from "@/lib/images/process";
import { downloadObject } from "@/lib/images/storage";
import { createSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { EDITABLE_POST_STATUSES } from "@/lib/validation/post";
import { getPageCredentials } from "@/services/facebookPageService";
import { getPostPreview, type PostRow } from "@/services/postService";

type Supabase = SupabaseClient<Database>;
type Action = "publish" | "schedule" | "sync_status" | "cancel";

// Facebook accepts scheduled posts 10 minutes to 30 days ahead.
export const MIN_SCHEDULE_LEAD_MS = 10 * 60 * 1000;
export const MAX_SCHEDULE_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;
export const PUBLISH_ACTIONS_PER_HOUR = 30;
const STUCK_PUBLISHING_MS = 10 * 60 * 1000;

export class PublishError extends Error {
  constructor(
    message: string,
    public status: 400 | 404 | 409 | 429 | 502 | 503,
  ) {
    super(message);
  }
}

/** Audit log row. Written with the service role (users can only read logs). */
async function logAttempt(
  postId: string,
  action: Action,
  success: boolean,
  detail: { response?: unknown; error?: unknown },
) {
  const err = detail.error;
  const row = {
    post_id: postId,
    action,
    success,
    // Only ids/flags are stored; tokens are never part of Graph responses we log.
    fb_response: (detail.response ?? null) as Json,
    error_code:
      err instanceof FacebookApiError && err.code !== null
        ? String(err.code)
        : err
          ? "internal"
          : null,
    error_message: err instanceof Error ? err.message.slice(0, 500) : null,
  };
  const { error } = await createSupabaseAdminClient()
    .from("publish_attempts")
    .insert(row);
  if (error) console.error("[publish_attempts.insert]", error);
}

const thaiError = (error: unknown) =>
  error instanceof FacebookApiError
    ? error.thaiMessage
    : "เกิดข้อผิดพลาดระหว่างโพสต์ กรุณาลองใหม่";

async function assertRateLimit(supabase: Supabase) {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("publish_attempts")
    .select("id", { count: "exact", head: true })
    .in("action", ["publish", "schedule"])
    .gte("created_at", since);
  if ((count ?? 0) >= PUBLISH_ACTIONS_PER_HOUR) {
    throw new PublishError(
      `โพสต์/ตั้งเวลาได้ไม่เกิน ${PUBLISH_ACTIONS_PER_HOUR} ครั้งต่อชั่วโมง`,
      429,
    );
  }
}

/**
 * Publish now (scheduledAt undefined) or schedule on Facebook.
 * Flow: checks → lock (status=publishing) → upload photos → create post → save result.
 */
export async function publishOrSchedule(
  supabase: Supabase,
  userId: string,
  postId: string,
  facebookPageId: string,
  scheduledAt?: Date,
) {
  const action: Action = scheduledAt ? "schedule" : "publish";

  const preview = await getPostPreview(supabase, postId);
  if (!preview) throw new PublishError("ไม่พบโพสต์", 404);
  const { post, images, issues } = preview;
  if (!EDITABLE_POST_STATUSES.includes(post.status)) {
    throw new PublishError("โพสต์นี้ถูกโพสต์หรือตั้งเวลาไปแล้ว", 409);
  }
  if (issues.length > 0) throw new PublishError(issues.join(" / "), 409);
  if (images.length === 0)
    throw new PublishError("โพสต์ต้องมีรูปอย่างน้อย 1 รูป", 409);

  if (scheduledAt) {
    const t = scheduledAt.getTime();
    if (
      t < Date.now() + MIN_SCHEDULE_LEAD_MS ||
      t > Date.now() + MAX_SCHEDULE_AHEAD_MS
    ) {
      throw new PublishError(
        "เวลาโพสต์ต้องอยู่ระหว่าง 10 นาทีถึง 30 วันจากตอนนี้",
        400,
      );
    }
    if (post.auction_ends_at && t >= new Date(post.auction_ends_at).getTime()) {
      throw new PublishError("เวลาโพสต์ต้องอยู่ก่อนเวลาปิดประมูล", 400);
    }
  }

  let page: Awaited<ReturnType<typeof getPageCredentials>>;
  try {
    page = await getPageCredentials(userId, facebookPageId);
  } catch (error) {
    if (error instanceof FacebookNotConfiguredError)
      throw new PublishError("ยังไม่ได้ตั้งค่า Facebook", 503);
    throw error;
  }
  if (!page)
    throw new PublishError("ไม่พบเพจที่เลือก กรุณาเชื่อมเพจในหน้าตั้งค่า", 400);

  await assertRateLimit(supabase);

  // Lock: only one request can move draft/failed → publishing.
  const { data: locked, error: lockError } = await supabase
    .from("posts")
    .update({
      status: "publishing",
      facebook_page_id: page.id,
      scheduled_at: scheduledAt ? scheduledAt.toISOString() : null,
      last_error: null,
    })
    .eq("id", postId)
    .in("status", EDITABLE_POST_STATUSES)
    .select("id")
    .maybeSingle();
  if (lockError) throw lockError;
  if (!locked) throw new PublishError("โพสต์นี้กำลังถูกโพสต์อยู่แล้ว", 409);

  const photoIds: string[] = [];
  try {
    // Upload images in post order as unpublished photos.
    const { data: paths } = await supabase
      .from("post_images")
      .select("sort_order, product_images(storage_path)")
      .eq("post_id", postId)
      .order("sort_order");
    for (const link of paths ?? []) {
      if (!link.product_images) continue;
      const display = await downloadObject(
        supabase,
        link.product_images.storage_path,
      );
      const jpeg = await renderFacebookImage(display);
      photoIds.push(
        await uploadUnpublishedPhoto(
          page.fbPageId,
          page.accessToken,
          jpeg,
          Boolean(scheduledAt),
        ),
      );
    }

    const params: Record<string, string | number> = {
      access_token: page.accessToken,
      message: post.caption,
    };
    photoIds.forEach((id, i) => {
      params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id });
    });
    if (scheduledAt) {
      params.published = "false";
      params.scheduled_publish_time = Math.floor(scheduledAt.getTime() / 1000);
    }
    const created = await graphPost<{ id?: string }>(
      `${page.fbPageId}/feed`,
      params,
    );
    if (!created.id)
      throw new FacebookApiError("feed returned no id", null, null, 200);

    const { data: saved, error } = await supabase
      .from("posts")
      .update(
        scheduledAt
          ? { status: "scheduled", fb_post_id: created.id }
          : {
              status: "published",
              fb_post_id: created.id,
              published_at: new Date().toISOString(),
            },
      )
      .eq("id", postId)
      .select()
      .single();
    if (error) throw error;
    await logAttempt(postId, action, true, {
      response: { id: created.id, photos: photoIds.length },
    });
    return saved;
  } catch (error) {
    // Clean up photos that were uploaded but never attached (best effort).
    for (const id of photoIds) {
      await graphDelete(id, page.accessToken).catch(() => undefined);
    }
    const message = thaiError(error);
    await supabase
      .from("posts")
      .update({ status: "failed", last_error: message })
      .eq("id", postId);
    await logAttempt(postId, action, false, { error });
    if (!(error instanceof FacebookApiError))
      console.error(`[publish.${action}]`, error);
    throw new PublishError(message, 502);
  }
}

/** Cancel a scheduled post: delete it on Facebook, then back to draft. */
export async function cancelScheduled(
  supabase: Supabase,
  userId: string,
  postId: string,
) {
  const { data: post } = await supabase
    .from("posts")
    .select("*")
    .eq("id", postId)
    .maybeSingle();
  if (!post) throw new PublishError("ไม่พบโพสต์", 404);
  if (
    post.status !== "scheduled" ||
    !post.fb_post_id ||
    !post.facebook_page_id
  ) {
    throw new PublishError("ยกเลิกได้เฉพาะโพสต์ที่ตั้งเวลาไว้", 409);
  }
  const page = await getPageCredentials(userId, post.facebook_page_id);
  if (!page) throw new PublishError("ไม่พบเพจของโพสต์นี้", 400);

  try {
    await graphDelete(post.fb_post_id, page.accessToken);
  } catch (error) {
    await logAttempt(postId, "cancel", false, { error });
    throw new PublishError(thaiError(error), 502);
  }
  const { data, error } = await supabase
    .from("posts")
    .update({
      status: "draft",
      fb_post_id: null,
      scheduled_at: null,
      last_error: null,
    })
    .eq("id", postId)
    .eq("status", "scheduled")
    .select()
    .maybeSingle();
  if (error) throw error;
  await logAttempt(postId, "cancel", true, {
    response: { deleted: post.fb_post_id },
  });
  return data;
}

/**
 * Ask Facebook whether a scheduled post has gone live.
 * `db` may be the user's client or the admin client (cron).
 */
export async function syncScheduledPost(db: Supabase, post: PostRow) {
  if (post.status !== "scheduled" || !post.fb_post_id || !post.facebook_page_id)
    return post;
  const page = await getPageCredentials(post.user_id, post.facebook_page_id);
  if (!page) return post;

  try {
    const remote = await graphGet<{ is_published?: boolean }>(post.fb_post_id, {
      fields: "is_published",
      access_token: page.accessToken,
    });
    await logAttempt(post.id, "sync_status", true, { response: remote });
    if (!remote.is_published) return post;
    const { data } = await db
      .from("posts")
      .update({
        status: "published",
        published_at: post.scheduled_at ?? new Date().toISOString(),
      })
      .eq("id", post.id)
      .eq("status", "scheduled")
      .select()
      .maybeSingle();
    return data ?? post;
  } catch (error) {
    await logAttempt(post.id, "sync_status", false, { error });
    if (error instanceof FacebookApiError && error.code === 100) {
      // The scheduled post no longer exists (deleted on Facebook).
      const { data } = await db
        .from("posts")
        .update({
          status: "failed",
          last_error: "ไม่พบโพสต์ที่ตั้งเวลาไว้บน Facebook (อาจถูกลบที่เพจ)",
        })
        .eq("id", post.id)
        .eq("status", "scheduled")
        .select()
        .maybeSingle();
      return data ?? post;
    }
    return post;
  }
}

/**
 * Housekeeping: sync scheduled posts whose time has passed, and fail posts
 * stuck in "publishing" (e.g. the server stopped mid-request).
 * With userId: only that user's posts (page load). Without: everyone (cron).
 */
export async function syncDuePosts(userId?: string) {
  const admin = createSupabaseAdminClient();
  const now = Date.now();

  let due = admin
    .from("posts")
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_at", new Date(now).toISOString())
    .limit(50);
  if (userId) due = due.eq("user_id", userId);
  const { data: duePosts } = await due;
  let synced = 0;
  for (const post of duePosts ?? []) {
    const after = await syncScheduledPost(admin, post);
    if (after.status !== "scheduled") synced++;
  }

  let stuck = admin
    .from("posts")
    .update({
      status: "failed",
      last_error:
        "ระบบไม่ทราบผลการโพสต์ กรุณาตรวจสอบที่เพจก่อนกดลองใหม่ เพื่อไม่ให้โพสต์ซ้ำ",
    })
    .eq("status", "publishing")
    .lt("updated_at", new Date(now - STUCK_PUBLISHING_MS).toISOString());
  if (userId) stuck = stuck.eq("user_id", userId);
  const { data: stuckPosts } = await stuck.select("id");

  return {
    checked: duePosts?.length ?? 0,
    synced,
    unstuck: stuckPosts?.length ?? 0,
  };
}
