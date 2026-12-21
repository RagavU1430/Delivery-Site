export interface Profile {
  id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  image_url: string;
  stock: number;
  category_id: string;
  created_at: string;
  description?: string;
  maker_story?: string;
  ingredients?: string;
  shelf_life?: string;
  delivery_estimate?: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  label: string;
  price: number;
  stock: number;
  sort_order: number;
  is_default: boolean;
}

export interface ProductDetail extends Product {
  category: Category | null;
  variants: ProductVariant[];
}

export type OrderStatus = "placed" | "packed" | "shipped" | "delivered" | "cancelled";

export interface OrderItem {
  id: string;
  order_id?: string;
  product_id: string | null;
  variant_id?: string | null;
  variant_label?: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
}

export interface Order {
  id: string;
  user_id?: string | null;
  full_name: string;
  mobile: string;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
  payment_method: "cod" | "upi" | string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  status: OrderStatus | string;
  created_at: string;
  order_items?: OrderItem[];
}

export type FeedbackStatus = "new" | "read" | "archived";

export interface Feedback {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  order_id: string | null;
  rating: number;
  message: string;
  status: FeedbackStatus | string;
  admin_note?: string | null;
  created_at: string;
}

export interface AdminAuditEntry {
  id: string;
  admin_email: string;
  action: string;
  entity: string;
  entity_id: string | null;
  details?: Record<string, unknown> | null;
  created_at: string;
}

export interface StorefrontSettings {
  announcementEnabled: boolean;
  announcement: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  featuredProductIds: string[];
  footerNote: string;
}
