import { notFound } from "next/navigation";
import { ProductForm } from "@/components/products/ProductForm";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";

export const metadata = { title: "แก้ไขสินค้า · ChuayPost" };

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: product } = await supabase
    .from("products")
    .select("id, name, price, chest, length, notes, status")
    .eq("id", id)
    .maybeSingle();
  if (!product) notFound();

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">แก้ไขสินค้า</h1>
      <ProductForm initial={product} />
    </section>
  );
}
