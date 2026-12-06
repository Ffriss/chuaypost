import Link from "next/link";
import { StatusBadge } from "@/components/products/StatusBadge";
import { buttonPrimary } from "@/components/ui/styles";
import { signedUrlMap } from "@/lib/images/storage";
import { createSupabaseServerClient } from "@/lib/supabase/serverClient";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
  type ProductStatus,
} from "@/lib/validation/product";

export const metadata = { title: "สินค้า · ChuayPost" };

const formatBaht = (n: number) => n.toLocaleString("th-TH");

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: rawStatus } = await searchParams;
  const status = PRODUCT_STATUSES.includes(rawStatus as ProductStatus)
    ? (rawStatus as ProductStatus)
    : undefined;

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("products")
    .select("*, product_images(storage_path, is_main)")
    .order("created_at", { ascending: false })
    .limit(100);
  // By default hide archived items; they show under their own filter.
  query = status ? query.eq("status", status) : query.neq("status", "archived");
  const { data: products, error } = await query;

  const mainPaths = (products ?? [])
    .map((p) => p.product_images.find((i) => i.is_main)?.storage_path)
    .filter((p): p is string => Boolean(p));
  const urls = await signedUrlMap(supabase, mainPaths);

  const filterLink = (value: ProductStatus | undefined, label: string) => (
    <Link
      key={label}
      href={value ? `/products?status=${value}` : "/products"}
      className={`rounded-full px-3 py-1 text-sm ${
        status === value
          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
          : "border border-neutral-300 dark:border-neutral-700"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">สินค้า</h1>
        <Link href="/products/new" className={buttonPrimary}>
          + เพิ่มสินค้า
        </Link>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="กรองตามสถานะ">
        {filterLink(undefined, "ทั้งหมด")}
        {PRODUCT_STATUSES.map((s) => filterLink(s, PRODUCT_STATUS_LABELS[s]))}
      </nav>

      {error && <p className="text-red-600">โหลดข้อมูลไม่สำเร็จ</p>}

      {products && products.length === 0 && (
        <p className="py-10 text-center opacity-60">
          ยังไม่มีสินค้า กด “เพิ่มสินค้า” เพื่อเริ่มต้น
        </p>
      )}

      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {products?.map((p) => {
          const main = p.product_images.find((i) => i.is_main);
          const url = main ? urls[main.storage_path] : undefined;
          return (
            <li key={p.id}>
              <Link
                href={`/products/${p.id}`}
                className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-2 hover:border-neutral-400 dark:border-neutral-800"
              >
                <div className="aspect-square overflow-hidden rounded bg-neutral-100 dark:bg-neutral-900">
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- signed URLs change hourly; next/image adds nothing here
                    <img
                      src={url}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs opacity-50">
                      ยังไม่มีรูป
                    </div>
                  )}
                </div>
                <span className="line-clamp-2 text-sm font-medium">
                  {p.name}
                </span>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {p.price !== null ? `${formatBaht(p.price)} บาท` : "—"}
                  </span>
                  <StatusBadge status={p.status} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
