import { z } from "zod";

const money = (label: string) =>
  z
    .number(`${label}ต้องเป็นตัวเลข`)
    .max(99_999_999, `${label}สูงเกินไป`)
    .multipleOf(0.01, `${label}มีทศนิยมได้ไม่เกิน 2 ตำแหน่ง`);

// Closing time must be at least this far in the future when saved/generated.
export const MIN_AUCTION_LEAD_MS = 10 * 60 * 1000; // 10 minutes

export const saleTermsSchema = z.object({
  postType: z.literal("sale"),
  salePrice: money("ราคาขาย").min(0, "ราคาขายต้องไม่ติดลบ"),
});

export const auctionTermsSchema = z.object({
  postType: z.literal("auction"),
  startingBid: money("ราคาเริ่มประมูล").positive(
    "ราคาเริ่มประมูลต้องมากกว่า 0",
  ),
  bidIncrement: money("บิดขั้นต่ำ").positive("บิดขั้นต่ำต้องมากกว่า 0"),
  // ISO 8601 with offset, e.g. 2026-11-28T21:00:00+07:00
  auctionEndsAt: z.iso
    .datetime({ offset: true, error: "กรุณาระบุวันเวลาปิดประมูล" })
    .refine(
      (v) => new Date(v).getTime() > Date.now() + MIN_AUCTION_LEAD_MS,
      "เวลาปิดประมูลต้องอยู่ในอนาคตอย่างน้อย 10 นาที",
    ),
});

// The client sends one shape or the other; `postType` decides which.
// No defaults for any amount: the system never guesses a price.
export const postTermsSchema = z.discriminatedUnion("postType", [
  saleTermsSchema,
  auctionTermsSchema,
]);

export const MAX_AI_IMAGES = 6;

export const generateRequestSchema = z.intersection(
  postTermsSchema,
  z.object({
    productId: z.uuid(),
    imageIds: z.array(z.uuid()).min(1).max(MAX_AI_IMAGES).optional(),
    includeHashtags: z.boolean().default(false),
  }),
);

export type GenerateRequest = z.infer<typeof generateRequestSchema>;

// ---------------------------------------------------------------------------
// Saving a post (draft). The client sends the editable parts; the server
// composes the final caption itself.
// ---------------------------------------------------------------------------
export const MAX_POST_IMAGES = 10;

const postContentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "กรุณาใส่เนื้อความโพสต์")
    .max(5000, "เนื้อความยาวเกิน 5000 ตัวอักษร"),
  includeHashtags: z.boolean().default(false),
  hashtags: z.array(z.string().max(100)).max(50).default([]),
  imageIds: z
    .array(z.uuid())
    .min(1, "เลือกรูปในโพสต์อย่างน้อย 1 รูป")
    .max(MAX_POST_IMAGES, `โพสต์หนึ่งมีรูปได้สูงสุด ${MAX_POST_IMAGES} รูป`),
  aiGenerationId: z.uuid().nullable().default(null),
});

export const createPostSchema = z.intersection(
  postTermsSchema,
  postContentSchema.extend({ productId: z.uuid() }),
);
export const updatePostSchema = z.intersection(
  postTermsSchema,
  postContentSchema,
);

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;

export const POST_STATUSES = [
  "draft",
  "scheduled",
  "publishing",
  "published",
  "failed",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];
export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  draft: "ฉบับร่าง",
  scheduled: "ตั้งเวลาแล้ว",
  publishing: "กำลังโพสต์",
  published: "เผยแพร่แล้ว",
  failed: "ล้มเหลว",
};
// Only these can still be edited or deleted by the user.
export const EDITABLE_POST_STATUSES: PostStatus[] = ["draft", "failed"];

export const publishSchema = z.object({
  facebookPageId: z.uuid("กรุณาเลือกเพจ"),
});
export const scheduleSchema = publishSchema.extend({
  scheduledAt: z.iso.datetime({ offset: true, error: "กรุณาระบุเวลาโพสต์" }),
});
