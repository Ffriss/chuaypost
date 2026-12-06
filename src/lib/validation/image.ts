import { z } from "zod";

const uuid = z.uuid("รหัสไม่ถูกต้อง");

export const uploadUrlSchema = z.object({
  productId: uuid,
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"], {
    error: "รองรับเฉพาะไฟล์ JPG, PNG และ WebP",
  }),
  size: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024, "ไฟล์ใหญ่เกิน 10 MB"),
});

export const completeUploadSchema = z.object({
  productId: uuid,
  imageId: uuid,
  path: z.string().min(1).max(300),
});

export const setMainSchema = z.object({ isMain: z.literal(true) });

export const reorderSchema = z.object({
  imageIds: z.array(uuid).min(1).max(10),
});

// Crop is expressed as fractions (0–1) of the rotated original, so it does not
// depend on the size the image happened to be displayed at in the browser.
const fraction = z.number().min(0).max(1);
export const cropSchema = z
  .object({ x: fraction, y: fraction, w: fraction, h: fraction })
  .refine((c) => c.w >= 0.05 && c.h >= 0.05, "พื้นที่ครอปเล็กเกินไป")
  .refine(
    (c) => c.x + c.w <= 1.0001 && c.y + c.h <= 1.0001,
    "พื้นที่ครอปเกินขอบรูป",
  );

export const editParamsSchema = z.object({
  rotate: z.union([
    z.literal(0),
    z.literal(90),
    z.literal(180),
    z.literal(270),
  ]),
  crop: cropSchema.nullable(),
});

export type Crop = z.infer<typeof cropSchema>;
export type EditParams = z.infer<typeof editParamsSchema>;

export const NO_EDITS: EditParams = { rotate: 0, crop: null };

/** Reads edit_params from the DB (may be {} for never-edited images). */
export function readEditParams(value: unknown): EditParams {
  const parsed = editParamsSchema.safeParse(value);
  return parsed.success ? parsed.data : NO_EDITS;
}
