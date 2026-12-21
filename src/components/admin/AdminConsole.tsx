"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

type AdminTab =
  | "dashboard"
  | "products"
  | "orders"
  | "categories"
  | "admins"
  | "feedback"
  | "storefront";
type OrderStatus = "placed" | "packed" | "shipped" | "delivered" | "cancelled";

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
}

interface AdminProductVariant {
  id?: string;
  label: string;
  price: number;
  stock: number;
  sort_order?: number;
  is_default?: boolean;
}

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  category_id: string;
  image_url: string;
  categories?: { id?: string; name: string; slug?: string } | null;
  description?: string;
  maker_story?: string;
  ingredients?: string;
  shelf_life?: string;
  delivery_estimate?: string;
  variants?: AdminProductVariant[];
}

interface AdminOrderItem {
  id: string;
  product_id: string | null;
  variant_label?: string | null;
  product_name?: string;
  name?: string;
  quantity: number;
  unit_price?: number;
  price?: number;
}

interface VariantDraft {
  label: string;
  price: string;
  stock: string;
  is_default: boolean;
}

interface AdminOrder {
  id: string;
  created_at: string;
  full_name: string;
  mobile: string;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
  payment_method: string;
  total: number;
  status: OrderStatus;
  order_items?: AdminOrderItem[];
}

const DEFAULT_PRODUCT_IMAGE = "/images/products/avakaya-mango-pickle.svg";
const ORDER_STATUSES: OrderStatus[] = [
  "placed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
];

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function AdminTextarea({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  hint?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-foreground mb-1.5"
      >
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-xl bg-white border border-border px-3.5 py-2.5 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 resize-y"
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export default function AdminPage({
  adminEmail,
}: {
  adminEmail?: string;
}) {
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState("");

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);

  const [search, setSearch] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [admins, setAdmins] = useState<
    Array<{
      id: string;
      email: string;
      isOwner: boolean;
      invitedBy: string | null;
      createdAt: string | null;
    }>
  >([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitingAdmin, setInvitingAdmin] = useState(false);
  const [removingAdminEmail, setRemovingAdminEmail] = useState("");

  const loadAdmins = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/admins");
      if (!res.ok) return;
      const data = await res.json();
      setAdmins(Array.isArray(data.admins) ? data.admins : []);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);

  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodStock, setProdStock] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodImageUrl, setProdImageUrl] = useState(DEFAULT_PRODUCT_IMAGE);
  const [prodDescription, setProdDescription] = useState("");
  const [prodMakerStory, setProdMakerStory] = useState("");
  const [prodIngredients, setProdIngredients] = useState("");
  const [prodShelfLife, setProdShelfLife] = useState("");
  const [prodDeliveryEstimate, setProdDeliveryEstimate] = useState("");
  const [prodVariants, setProdVariants] = useState<VariantDraft[]>([]);
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setBannerError("");
    try {
      const [prodRes, catRes, ordRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/admin/categories"),
        fetch("/api/admin/orders"),
      ]);

      if (prodRes.status === 401 || prodRes.status === 403) {
        setBannerError("Admin access required. Please log in with an authorized account.");
        setLoading(false);
        return;
      }

      const [prodJson, catJson, ordJson] = await Promise.all([
        prodRes.json(),
        catRes.json(),
        ordRes.json(),
      ]);

      if (!prodRes.ok) throw new Error(prodJson.error || "Failed to load products");
      if (!catRes.ok) throw new Error(catJson.error || "Failed to load categories");
      if (!ordRes.ok) throw new Error(ordJson.error || "Failed to load orders");

      const loadedCategories: AdminCategory[] = catJson.categories || catJson.data || catJson || [];
      setProducts(prodJson.products || prodJson.data || prodJson || []);
      setCategories(loadedCategories);
      setOrders(ordJson.orders || ordJson.data || ordJson || []);
      if (loadedCategories.length > 0) {
        setProdCategoryId((prev) => prev || loadedCategories[0].id);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Unable to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const openAddModal = () => {
    setEditingProduct(null);
    setProdName("");
    setProdPrice("");
    setProdStock("20");
    setProdCategoryId(categories[0]?.id || "");
    setProdImageUrl(DEFAULT_PRODUCT_IMAGE);
    setProdDescription("");
    setProdMakerStory("");
    setProdIngredients("");
    setProdShelfLife("");
    setProdDeliveryEstimate("");
    setProdVariants([]);
    setBannerError("");
    setModalOpen(true);
  };

  const openEditModal = (product: AdminProduct) => {
    setEditingProduct(product);
    setProdName(product.name);
    setProdPrice(String(product.price));
    setProdStock(String(product.stock));
    setProdCategoryId(product.category_id);
    setProdImageUrl(product.image_url || DEFAULT_PRODUCT_IMAGE);
    setProdDescription(product.description ?? "");
    setProdMakerStory(product.maker_story ?? "");
    setProdIngredients(product.ingredients ?? "");
    setProdShelfLife(product.shelf_life ?? "");
    setProdDeliveryEstimate(product.delivery_estimate ?? "");
    const seededVariants: VariantDraft[] = [...(product.variants ?? [])]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((variant) => ({
        label: variant.label,
        price: String(variant.price),
        stock: String(variant.stock),
        is_default: Boolean(variant.is_default),
      }));
    if (
      seededVariants.length > 0 &&
      !seededVariants.some((variant) => variant.is_default)
    ) {
      seededVariants[0] = { ...seededVariants[0], is_default: true };
    }
    setProdVariants(seededVariants);
    setBannerError("");
    setModalOpen(true);
  };

  const addVariantDraft = () => {
    setProdVariants((prev) => [
      ...prev,
      {
        label: "",
        price: prev.length === 0 ? prodPrice : "",
        stock: "0",
        is_default: prev.length === 0,
      },
    ]);
  };

  const updateVariantDraft = (index: number, patch: Partial<VariantDraft>) => {
    setProdVariants((prev) =>
      prev.map((variant, i) =>
        i === index ? { ...variant, ...patch } : variant
      )
    );
  };

  const setDefaultVariantDraft = (index: number) => {
    setProdVariants((prev) =>
      prev.map((variant, i) => ({ ...variant, is_default: i === index }))
    );
  };

  const removeVariantDraft = (index: number) => {
    setProdVariants((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length > 0 && !next.some((variant) => variant.is_default)) {
        next[0] = { ...next[0], is_default: true };
      }
      return next;
    });
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setBannerError("");
    setBannerSuccess("");

    if (!prodName.trim() || !prodCategoryId) {
      setBannerError("Please fill in a valid product name and category.");
      return;
    }

    const hasVariants = prodVariants.length > 0;
    const variantsPayload: Array<{
      label: string;
      price: number;
      stock: number;
      is_default: boolean;
    }> = [];

    if (hasVariants) {
      const seenLabels = new Set<string>();
      for (const draft of prodVariants) {
        const label = draft.label.trim();
        if (!label) {
          setBannerError("Every pack variant needs a label.");
          return;
        }
        if (seenLabels.has(label.toLowerCase())) {
          setBannerError(`Duplicate pack variant label "${label}".`);
          return;
        }
        const variantPrice = Number(draft.price);
        const variantStock = Number(draft.stock);
        if (
          draft.price.trim() === "" ||
          !Number.isInteger(variantPrice) ||
          variantPrice < 0
        ) {
          setBannerError(`Enter a valid whole-number price for "${label}".`);
          return;
        }
        if (
          draft.stock.trim() === "" ||
          !Number.isInteger(variantStock) ||
          variantStock < 0
        ) {
          setBannerError(`Enter a valid whole-number stock for "${label}".`);
          return;
        }
        seenLabels.add(label.toLowerCase());
        variantsPayload.push({
          label,
          price: variantPrice,
          stock: variantStock,
          is_default: Boolean(draft.is_default),
        });
      }

      if (!variantsPayload.some((variant) => variant.is_default)) {
        variantsPayload[0] = { ...variantsPayload[0], is_default: true };
      }
    } else {
      const priceNum = Number(prodPrice);
      const stockNum = Number(prodStock);
      if (
        prodPrice.trim() === "" ||
        prodStock.trim() === "" ||
        !Number.isInteger(priceNum) ||
        !Number.isInteger(stockNum) ||
        priceNum < 0 ||
        stockNum < 0
      ) {
        setBannerError("Please fill in a valid whole-number price and stock.");
        return;
      }
    }

    // With pack variants the product mirrors the default pack price and the
    // total stock across packs; without variants the base price/stock apply.
    const defaultVariant =
      variantsPayload.find((variant) => variant.is_default) ?? variantsPayload[0];
    const price = hasVariants
      ? defaultVariant.price
      : Math.round(Number(prodPrice));
    const stock = hasVariants
      ? variantsPayload.reduce((sum, variant) => sum + variant.stock, 0)
      : Math.round(Number(prodStock));

    setSavingProduct(true);
    try {
      const payload = {
        name: prodName.trim(),
        price,
        stock,
        category_id: prodCategoryId,
        image_url: prodImageUrl.trim() || DEFAULT_PRODUCT_IMAGE,
        description: prodDescription.trim(),
        maker_story: prodMakerStory.trim(),
        ingredients: prodIngredients.trim(),
        shelf_life: prodShelfLife.trim(),
        delivery_estimate: prodDeliveryEstimate.trim(),
        variants: variantsPayload,
      };

      const res = await fetch(
        editingProduct
          ? `/api/admin/products/${editingProduct.id}`
          : "/api/admin/products",
        {
          method: editingProduct ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Unable to save product");
        return;
      }

      setModalOpen(false);
      setBannerSuccess(editingProduct ? "Product updated." : "Product added.");
      await loadAll();
    } catch {
      setBannerError("Network error while saving product.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    setBannerError("");
    setBannerSuccess("");
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || `Unable to delete ${name}`);
        return;
      }
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setBannerSuccess(`Deleted "${name}".`);
    } catch {
      setBannerError("Network error while deleting product.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    setBannerError("");
    setBannerSuccess("");
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Unable to update order status");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
      setBannerSuccess(`Order ${orderId.slice(0, 8).toUpperCase()} marked as ${status}.`);
    } catch {
      setBannerError("Network error while updating order.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setBannerError("");
    setBannerSuccess("");
    if (!catName.trim()) {
      setBannerError("Category name is required.");
      return;
    }

    setSavingCategory(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          slug: catSlug.trim() || toSlug(catName),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Unable to create category");
        return;
      }
      setCatName("");
      setCatSlug("");
      setBannerSuccess("Category added.");
      await loadAll();
    } catch {
      setBannerError("Network error while creating category.");
    } finally {
      setSavingCategory(false);
    }
  };

  const defaultVariantDraft =
    prodVariants.find((variant) => variant.is_default) ?? prodVariants[0];
  const defaultVariantDraftPrice = defaultVariantDraft
    ? Number(defaultVariantDraft.price)
    : NaN;
  const variantsDraftStock = prodVariants.reduce((sum, variant) => {
    const stockNum = Number(variant.stock);
    return sum + (Number.isFinite(stockNum) ? Math.max(0, stockNum) : 0);
  }, 0);

  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      <header className="sticky top-0 z-30 bg-background border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
        <div className="mx-auto max-w-6xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-serif text-xl sm:text-2xl font-semibold text-foreground tracking-tight truncate">
              Sirunalli Admin
            </span>
            <kbd className="hidden sm:inline-flex items-center rounded-lg border border-border bg-white px-2 py-0.5 text-xs font-medium text-muted">
              Shift+A
            </kbd>
            {adminEmail && (
              <span className="hidden lg:inline text-xs text-muted truncate max-w-[220px]">
                {adminEmail}
              </span>
            )}
          </div>

          <Link
            href="/products"
            className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>View store</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-3 sm:px-4 py-5 sm:py-8 space-y-6">
        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {(
            [
              { id: "products", label: `Products (${products.length})` },
              { id: "orders", label: `Orders (${orders.length})` },
              { id: "categories", label: `Categories (${categories.length})` },
              { id: "admins", label: `Admins (${admins.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setBannerError("");
                  setBannerSuccess("");
                }}
                className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors ${
                  active
                    ? "bg-accent text-white border-accent"
                    : "bg-white text-foreground border-border hover:bg-background"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {bannerError && (
          <div
            role="alert"
            className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
          >
            {bannerError}
          </div>
        )}

        {bannerSuccess && (
          <div
            role="status"
            className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
          >
            {bannerSuccess}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-border rounded-xl p-8 text-center text-base text-muted">
            Loading admin console...
          </div>
        ) : tab === "products" ? (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  aria-label="Search admin products"
                  className="w-full min-h-[44px] rounded-xl bg-white border border-border pl-10 pr-4 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
                />
              </div>

              <Button type="button" onClick={openAddModal}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add product</span>
              </Button>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-border rounded-xl p-8 text-center text-base text-muted">
                No products found.
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {filteredProducts.map((product) => (
                    <div
                      key={product.id}
                      className="bg-white border border-border rounded-xl p-3 flex items-center gap-3"
                    >
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-16 w-16 rounded-xl object-cover bg-background border border-border shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-base font-medium text-foreground truncate">
                          {product.name}
                        </p>
                        <p className="text-xs text-muted truncate">
                          {product.categories?.name ||
                            categoryMap.get(product.category_id) ||
                            "Uncategorized"}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {formatPrice(product.price)} · Stock: {product.stock}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          aria-label={`Edit ${product.name}`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => handleDeleteProduct(product.id, product.name)}
                          aria-label={`Delete ${product.name}`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-error disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block bg-white border border-border rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-background/60 text-xs uppercase tracking-wider text-muted">
                        <th className="py-3 px-4 font-medium">Product</th>
                        <th className="py-3 px-4 font-medium">Category</th>
                        <th className="py-3 px-4 font-medium">Price</th>
                        <th className="py-3 px-4 font-medium">Stock</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {filteredProducts.map((product) => (
                        <tr key={product.id} className="hover:bg-background/40">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={product.image_url}
                                alt={product.name}
                                className="h-11 w-11 rounded-xl object-cover bg-background border border-border shrink-0"
                              />
                              <span className="font-medium text-foreground">
                                {product.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-muted">
                            {product.categories?.name ||
                              categoryMap.get(product.category_id) ||
                              "—"}
                          </td>
                          <td className="py-3 px-4 font-semibold text-foreground">
                            {formatPrice(product.price)}
                          </td>
                          <td className="py-3 px-4 text-foreground">{product.stock}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(product)}
                                aria-label={`Edit ${product.name}`}
                                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl text-foreground hover:bg-border/40"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === product.id}
                                onClick={() => handleDeleteProduct(product.id, product.name)}
                                aria-label={`Delete ${product.name}`}
                                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl text-muted hover:text-error disabled:opacity-40"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        ) : tab === "orders" ? (
          <section className="space-y-3">
            {orders.length === 0 ? (
              <div className="bg-white border border-border rounded-xl p-8 text-center text-base text-muted">
                No orders yet.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-border rounded-xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Order #{order.id.slice(0, 8).toUpperCase()}
                      </p>
                      <p className="text-xs text-muted">
                        {new Date(order.created_at).toLocaleString("en-IN")} ·{" "}
                        {order.payment_method.toUpperCase()}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <span className="text-base font-semibold text-foreground">
                        {formatPrice(order.total)}
                      </span>
                      <select
                        aria-label={`Status for order ${order.id.slice(0, 8)}`}
                        value={order.status}
                        disabled={updatingOrderId === order.id}
                        onChange={(e) =>
                          handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                        }
                        className="min-h-[44px] rounded-xl bg-background border border-border px-3 text-sm font-medium text-foreground capitalize focus:border-accent focus:outline-none disabled:opacity-50"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="font-medium text-foreground">
                        {order.full_name} · {order.mobile}
                      </p>
                      <p className="text-muted">
                        {order.address_line}, {order.city}, {order.state} –{" "}
                        {order.pincode}
                      </p>
                    </div>

                    <div className="space-y-1">
                      {(order.order_items || []).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-muted"
                        >
                          <span className="truncate">
                            {item.product_name || item.name || "Item"}
                            {item.variant_label
                              ? ` (${item.variant_label})`
                              : ""}{" "}
                            × {item.quantity}
                          </span>
                          <span className="shrink-0 font-medium text-foreground">
                            {formatPrice((item.unit_price ?? item.price ?? 0) * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <form
              onSubmit={handleAddCategory}
              className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-4"
            >
              <h2 className="font-serif text-xl font-semibold text-foreground">
                Add category
              </h2>

              <Input
                label="Category name"
                type="text"
                placeholder="Herbal Teas"
                value={catName}
                onChange={(e) => {
                  setCatName(e.target.value);
                  if (!catSlug) {
                    setCatSlug("");
                  }
                }}
              />

              <Input
                label="Slug (optional)"
                type="text"
                placeholder="herbal-teas"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
              />

              <Button type="submit" fullWidth loading={savingCategory}>
                Create category
              </Button>
            </form>

            <div className="lg:col-span-2 bg-white border border-border rounded-xl divide-y divide-border">
              {categories.length === 0 ? (
                <p className="p-6 text-center text-muted">No categories yet.</p>
              ) : (
                categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <span className="text-base font-medium text-foreground">
                      {cat.name}
                    </span>
                    <span className="text-xs font-mono text-muted bg-background border border-border rounded-lg px-2.5 py-1">
                      {cat.slug}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* Admins Tab */}
        {tab === "admins" && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const email = inviteEmail.trim().toLowerCase();
                if (!email) return;
                setBannerError("");
                setBannerSuccess("");
                setInvitingAdmin(true);
                try {
                  const res = await fetch("/api/admin/admins", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setBannerError(data.error || "Unable to add admin.");
                  } else {
                    setBannerSuccess(data.message || "Admin invited.");
                    setInviteEmail("");
                    await loadAdmins();
                  }
                } catch {
                  setBannerError("Network error while inviting admin.");
                } finally {
                  setInvitingAdmin(false);
                }
              }}
              className="bg-white border border-border rounded-xl p-5 space-y-4"
            >
              <div>
                <h2 className="font-serif text-xl font-semibold text-foreground">
                  Invite admin
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Adds them as an admin and sends an invitation email.
                </p>
              </div>

              <Input
                label="Admin email"
                type="email"
                placeholder="name@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />

              <Button type="submit" fullWidth loading={invitingAdmin}>
                Add &amp; send invite
              </Button>
            </form>

            <div className="lg:col-span-2 bg-white border border-border rounded-xl divide-y divide-border">
              {admins.length === 0 ? (
                <p className="p-6 text-center text-muted">No admins found.</p>
              ) : (
                admins.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-base font-medium text-foreground truncate">
                        {entry.email}
                      </p>
                      <p className="text-xs text-muted">
                        {entry.isOwner
                          ? "Primary owner (.env ADMIN_EMAIL)"
                          : entry.invitedBy
                            ? `Invited by ${entry.invitedBy}`
                            : "Invited admin"}
                      </p>
                    </div>

                    {entry.isOwner ? (
                      <span className="shrink-0 text-xs font-medium text-accent bg-background border border-border rounded-lg px-2.5 py-1">
                        Owner
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={removingAdminEmail === entry.email}
                        onClick={async () => {
                          setBannerError("");
                          setBannerSuccess("");
                          setRemovingAdminEmail(entry.email);
                          try {
                            const res = await fetch("/api/admin/admins", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ email: entry.email }),
                            });
                            const data = await res.json();
                            if (!res.ok) {
                              setBannerError(
                                data.error || "Unable to remove admin."
                              );
                            } else {
                              setBannerSuccess(
                                `Removed ${entry.email} from admins.`
                              );
                              await loadAdmins();
                            }
                          } catch {
                            setBannerError("Network error while removing admin.");
                          } finally {
                            setRemovingAdminEmail("");
                          }
                        }}
                        aria-label={`Remove ${entry.email}`}
                        className="shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-error transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? "Edit product" : "Add product"}
        >
          <div className="w-full max-w-lg bg-white border border-border rounded-xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h2 className="font-serif text-xl font-semibold text-foreground">
                {editingProduct ? "Edit product" : "Add product"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-foreground"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <Input
                label="Product name"
                type="text"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Avakaya Mango Pickle"
                required
              />

              {prodVariants.length === 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Price (₹)"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="240"
                    required
                  />
                  <Input
                    label="Stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    placeholder="25"
                    required
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-background px-3.5 py-3 text-xs leading-relaxed text-muted">
                  Price and stock come from the pack variants: default pack{" "}
                  <span className="font-medium text-foreground">
                    {defaultVariantDraft?.label.trim() || "first variant"}
                  </span>{" "}
                  at{" "}
                  <span className="font-medium text-foreground">
                    {Number.isFinite(defaultVariantDraftPrice)
                      ? formatPrice(defaultVariantDraftPrice)
                      : "—"}
                  </span>
                  , {variantsDraftStock} in stock across{" "}
                  {prodVariants.length}{" "}
                  {prodVariants.length === 1 ? "pack" : "packs"}.
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-prod-category"
                  className="block text-sm font-medium text-foreground mb-1.5"
                >
                  Category
                </label>
                <select
                  id="admin-prod-category"
                  value={prodCategoryId}
                  onChange={(e) => setProdCategoryId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-border px-3.5 text-base text-foreground focus:border-accent focus:outline-none"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-foreground">
                  Product image
                </span>
                <div className="flex items-center gap-3">
                  <img
                    src={prodImageUrl || DEFAULT_PRODUCT_IMAGE}
                    alt="Product preview"
                    className="h-16 w-16 rounded-xl object-cover bg-background border border-border shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-border bg-white px-4 text-sm font-medium text-foreground hover:bg-background transition-colors">
                      {uploadingImage ? "Uploading..." : "Upload image"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                        className="sr-only"
                        disabled={uploadingImage}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          setUploadError("");
                          setUploadingImage(true);
                          try {
                            const formData = new FormData();
                            formData.append("file", file);
                            const res = await fetch("/api/admin/upload", {
                              method: "POST",
                              body: formData,
                            });
                            const data = await res.json();
                            if (!res.ok) {
                              setUploadError(
                                data.error || "Unable to upload image."
                              );
                            } else if (data.url) {
                              setProdImageUrl(data.url);
                            }
                          } catch {
                            setUploadError("Network error while uploading image.");
                          } finally {
                            setUploadingImage(false);
                          }
                        }}
                      />
                    </label>
                    <p className="text-xs text-muted">
                      JPG, PNG, WebP, GIF, or SVG (max 5 MB)
                    </p>
                  </div>
                </div>
                {uploadError && (
                  <p role="alert" className="text-sm text-error">
                    {uploadError}
                  </p>
                )}
              </div>

              <Input
                label="Or paste image URL"
                type="text"
                value={prodImageUrl}
                onChange={(e) => setProdImageUrl(e.target.value)}
                placeholder={DEFAULT_PRODUCT_IMAGE}
              />

              <div className="pt-3 border-t border-border space-y-2.5">
                <div>
                  <h3 className="text-sm font-medium text-foreground">
                    Pack variants
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Add pack sizes with their own price and stock. Leave empty
                    to sell this product at the single price and stock.
                  </p>
                </div>

                {prodVariants.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-background px-3.5 py-3 text-xs text-muted">
                    No pack variants. This product uses the single price and
                    stock above.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {prodVariants.map((variant, index) => (
                      <li
                        key={index}
                        className="rounded-xl border border-border bg-background p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                            <input
                              type="radio"
                              name="admin-variant-default"
                              checked={variant.is_default}
                              onChange={() => setDefaultVariantDraft(index)}
                              className="h-4 w-4 accent-[#B5573A]"
                            />
                            <span>Default pack</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => removeVariantDraft(index)}
                            aria-label={`Remove pack variant ${index + 1}`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-error transition-colors"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div>
                          <label
                            htmlFor={`admin-variant-label-${index}`}
                            className="block text-xs font-medium text-muted mb-1"
                          >
                            Label
                          </label>
                          <input
                            id={`admin-variant-label-${index}`}
                            type="text"
                            value={variant.label}
                            onChange={(e) =>
                              updateVariantDraft(index, {
                                label: e.target.value,
                              })
                            }
                            placeholder="250 g"
                            className="w-full min-h-[44px] rounded-xl bg-white border border-border px-3.5 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor={`admin-variant-price-${index}`}
                              className="block text-xs font-medium text-muted mb-1"
                            >
                              Price (₹)
                            </label>
                            <input
                              id={`admin-variant-price-${index}`}
                              type="number"
                              inputMode="numeric"
                              min={0}
                              step={1}
                              value={variant.price}
                              onChange={(e) =>
                                updateVariantDraft(index, {
                                  price: e.target.value,
                                })
                              }
                              placeholder="249"
                              className="w-full min-h-[44px] rounded-xl bg-white border border-border px-3.5 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`admin-variant-stock-${index}`}
                              className="block text-xs font-medium text-muted mb-1"
                            >
                              Stock
                            </label>
                            <input
                              id={`admin-variant-stock-${index}`}
                              type="number"
                              inputMode="numeric"
                              min={0}
                              step={1}
                              value={variant.stock}
                              onChange={(e) =>
                                updateVariantDraft(index, {
                                  stock: e.target.value,
                                })
                              }
                              placeholder="10"
                              className="w-full min-h-[44px] rounded-xl bg-white border border-border px-3.5 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={addVariantDraft}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-dashed border-border bg-white text-sm font-medium text-foreground hover:bg-background inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add variant</span>
                </button>
              </div>

              <div className="pt-3 border-t border-border space-y-4">
                <AdminTextarea
                  id="admin-prod-description"
                  label="Short description"
                  value={prodDescription}
                  onChange={setProdDescription}
                  placeholder="Sun-cured raw mango in cold-pressed sesame oil and a family masala."
                  rows={2}
                />
                <AdminTextarea
                  id="admin-prod-maker-story"
                  label="The maker's story"
                  value={prodMakerStory}
                  onChange={setProdMakerStory}
                  placeholder="How this product is made, in your own words."
                  rows={3}
                />
                <AdminTextarea
                  id="admin-prod-ingredients"
                  label="Ingredients"
                  value={prodIngredients}
                  onChange={setProdIngredients}
                  placeholder="Raw mango, sesame oil, mustard, fenugreek"
                  rows={2}
                  hint="Separate each ingredient with a comma."
                />
                <AdminTextarea
                  id="admin-prod-shelf-life"
                  label="Shelf life"
                  value={prodShelfLife}
                  onChange={setProdShelfLife}
                  placeholder="6 months stored in an airtight jar."
                  rows={2}
                />
                <AdminTextarea
                  id="admin-prod-delivery-estimate"
                  label="Delivery estimate"
                  value={prodDeliveryEstimate}
                  onChange={setProdDeliveryEstimate}
                  placeholder="Dispatched in 2–3 days · Delivered in 3–7 days across India"
                  rows={2}
                  hint="Leave blank to use the default delivery estimate."
                />
              </div>

              <div className="pt-2 flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" fullWidth loading={savingProduct}>
                  {editingProduct ? "Save changes" : "Create product"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
