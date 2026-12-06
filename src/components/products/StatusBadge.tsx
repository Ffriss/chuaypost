import {
  PRODUCT_STATUS_LABELS,
  type ProductStatus,
} from "@/lib/validation/product";

const COLORS: Record<ProductStatus, string> = {
  available:
    "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  reserved:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  sold: "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
  archived:
    "bg-neutral-100 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-500",
};

export function StatusBadge({ status }: { status: ProductStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${COLORS[status]}`}
    >
      {PRODUCT_STATUS_LABELS[status]}
    </span>
  );
}
