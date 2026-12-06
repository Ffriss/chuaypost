import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.email("อีเมลไม่ถูกต้อง"),
  password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร").max(72),
});

export type Credentials = z.infer<typeof credentialsSchema>;
