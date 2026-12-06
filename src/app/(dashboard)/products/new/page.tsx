import { ProductForm } from "@/components/products/ProductForm";

export const metadata = { title: "เพิ่มสินค้า · ChuayPost" };

export default function NewProductPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">เพิ่มสินค้า</h1>
      <p className="text-sm opacity-70">
        กรอกข้อมูลพื้นฐานก่อน แล้วอัปโหลดรูปในหน้าถัดไป
      </p>
      <ProductForm />
    </section>
  );
}
