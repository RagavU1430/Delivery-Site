export interface CartItem {
  productId: string;
  variantId: string | null;
  variantLabel: string | null;
  name: string;
  price: number;
  image_url: string;
  stock: number;
  quantity: number;
}

const CART_KEY = "sirunalli_cart";
const CART_EVENT = "sirunalli-cart-updated";

/**
 * Unique identity of a cart line. A product bought in two different pack
 * sizes (variants) becomes two separate lines. Legacy items without a variant
 * keep using the plain product id.
 */
export function cartItemKey(item: {
  productId: string;
  variantId?: string | null;
}): string {
  return item.variantId ? `${item.productId}::${item.variantId}` : item.productId;
}

function normalizeItem(raw: unknown): CartItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Partial<CartItem>;
  if (typeof item.productId !== "string") return null;
  return {
    productId: item.productId,
    variantId: item.variantId ?? null,
    variantLabel: item.variantLabel ?? null,
    name: item.name ?? "",
    price: typeof item.price === "number" ? item.price : 0,
    image_url: item.image_url ?? "",
    stock: typeof item.stock === "number" ? item.stock : 0,
    quantity: typeof item.quantity === "number" ? item.quantity : 1,
  };
}

export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeItem)
      .filter((item): item is CartItem => item !== null);
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CART_EVENT));
}

export function clearCart(): void {
  writeCart([]);
}

export function subscribeCart(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(CART_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CART_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
