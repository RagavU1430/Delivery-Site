import type { Order, Product } from "@/types/database";

/** Columns needed to render the shared order history list (orders + nested items). */
export const ORDER_HISTORY_SELECT =
  "id, created_at, status, payment_method, subtotal, delivery_fee, total, full_name, mobile, address_line, city, state, pincode, order_items(id, product_id, variant_id, variant_label, product_name, unit_price, quantity)";

/** Product fields needed for thumbnails, product links and "Buy again". */
export const ORDER_PRODUCT_SELECT =
  "id, name, slug, image_url, price, stock, category_id, created_at";

/** Product lookup keyed by product id; missing keys mean the product no longer exists. */
export type OrderProductMap = Record<string, Product | undefined>;

export function collectOrderProductIds(orders: Order[]): string[] {
  const ids = new Set<string>();
  for (const order of orders) {
    for (const item of order.order_items ?? []) {
      if (item.product_id) ids.add(item.product_id);
    }
  }
  return Array.from(ids);
}

export function toProductMap(products: Product[]): OrderProductMap {
  const map: OrderProductMap = {};
  for (const product of products) {
    map[product.id] = product;
  }
  return map;
}
