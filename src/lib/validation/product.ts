import { z } from "zod";

export const PRODUCT_STATUSES = [
  "available",
  "reserved",
  "sold",
  "archived",
] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  available: "พร้อมขาย",
  reserved: "ติดจอง",
  sold: "ขายแล้ว",
  archived: "เก็บถาวร",
};

// Empty form fields arrive as "" or null; treat both as "not provided".
const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    schema.nullable(),
  );

export const productFieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อสินค้า")
    .max(200, "ชื่อสินค้ายาวเกิน 200 ตัวอักษร"),
  price: optionalNumber(
    z
      .number("ราคาต้องเป็นตัวเลข")
      .min(0, "ราคาต้องไม่ติดลบ")
      .max(99_999_999, "ราคาสูงเกินไป"),
  ),
  chest: optionalNumber(
    z
      .number("รอบอกต้องเป็นตัวเลข")
      .positive("รอบอกต้องมากกว่า 0")
      .max(999, "รอบอกไม่ถูกต้อง"),
  ),
  length: optionalNumber(
    z
      .number("ความยาวต้องเป็นตัวเลข")
      .positive("ความยาวต้องมากกว่า 0")
      .max(999, "ความยาวไม่ถูกต้อง"),
  ),
  notes: z.preprocess(
    (v) =>
      v === undefined || (typeof v === "string" && v.trim() === "") ? null : v,
    z.string().trim().max(2000, "หมายเหตุยาวเกิน 2000 ตัวอักษร").nullable(),
  ),
});

export const createProductSchema = productFieldsSchema.extend({
  status: z.enum(PRODUCT_STATUSES).default("available"),
});

// PATCH: any subset of fields (e.g. only { status }).
export const updateProductSchema = productFieldsSchema
  .extend({ status: z.enum(PRODUCT_STATUSES) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "ไม่มีข้อมูลที่จะแก้ไข");

export type CreateProductInput = z.infer<typeof createProductSchema>;
