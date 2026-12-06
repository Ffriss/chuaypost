import "server-only";
import { facebookConfig } from "./config";

// Minimal Meta Graph API client. Tokens are sent in the request body for POST
// (not the URL), and are never included in errors or logs.

export class FacebookApiError extends Error {
  constructor(
    message: string,
    public code: number | null,
    public subcode: number | null,
    public httpStatus: number,
  ) {
    super(message);
  }

  /** Human-readable Thai explanation for the user. */
  get thaiMessage(): string {
    switch (this.code) {
      case 190:
        return "สิทธิ์การเข้าถึงเพจหมดอายุหรือถูกยกเลิก กรุณาเชื่อมเพจใหม่ในหน้าตั้งค่า";
      case 10:
      case 200:
      case 3:
        return "แอปยังไม่ได้รับสิทธิ์โพสต์ลงเพจนี้ กรุณาเชื่อมเพจใหม่และอนุญาตทุกสิทธิ์";
      case 4:
      case 17:
      case 32:
      case 613:
        return "Facebook จำกัดจำนวนคำขอชั่วคราว กรุณารอสักครู่แล้วลองใหม่";
      case 368:
        return "Facebook บล็อกการโพสต์ชั่วคราว (อาจถูกมองว่าเป็นสแปม)";
      case 100:
        return "Facebook ไม่ยอมรับข้อมูลที่ส่งไป (เช่น รูปหรือเวลาที่ตั้งไม่ถูกต้อง)";
      default:
        return "Facebook ตอบกลับด้วยข้อผิดพลาด กรุณาลองใหม่";
    }
  }
}

type Params = Record<string, string | number | boolean | undefined>;

async function parse(response: Response) {
  const json = (await response.json().catch(() => null)) as
    | ({
        error?: { message?: string; code?: number; error_subcode?: number };
      } & Record<string, unknown>)
    | null;
  if (!response.ok || json?.error) {
    throw new FacebookApiError(
      json?.error?.message ?? `HTTP ${response.status}`,
      json?.error?.code ?? null,
      json?.error?.error_subcode ?? null,
      response.status,
    );
  }
  return json ?? {};
}

function toForm(params: Params) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) body.set(k, String(v));
  }
  return body;
}

export async function graphGet<T = Record<string, unknown>>(
  path: string,
  params: Params,
) {
  const url = new URL(
    `${facebookConfig().graphUrl}/${path.replace(/^\//, "")}`,
  );
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  return (await parse(response)) as T;
}

export async function graphPost<T = Record<string, unknown>>(
  path: string,
  params: Params,
) {
  const response = await fetch(
    `${facebookConfig().graphUrl}/${path.replace(/^\//, "")}`,
    {
      method: "POST",
      body: toForm(params),
      signal: AbortSignal.timeout(60_000),
    },
  );
  return (await parse(response)) as T;
}

export async function graphDelete(path: string, accessToken: string) {
  const response = await fetch(
    `${facebookConfig().graphUrl}/${path.replace(/^\//, "")}`,
    {
      method: "DELETE",
      body: toForm({ access_token: accessToken }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  return parse(response);
}

/** Uploads image bytes as an unpublished photo; returns its photo id. */
export async function uploadUnpublishedPhoto(
  pageId: string,
  accessToken: string,
  jpeg: Buffer,
  temporary: boolean,
) {
  const form = new FormData();
  form.set("access_token", accessToken);
  form.set("published", "false");
  if (temporary) form.set("temporary", "true"); // required for scheduled posts
  form.set(
    "source",
    new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }),
    "photo.jpg",
  );
  const response = await fetch(
    `${facebookConfig().graphUrl}/${pageId}/photos`,
    {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(60_000),
    },
  );
  const json = (await parse(response)) as { id?: string };
  if (!json.id)
    throw new FacebookApiError("photo upload returned no id", null, null, 200);
  return json.id;
}
