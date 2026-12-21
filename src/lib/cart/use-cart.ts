"use client";

import { useCallback, useEffect, useState } from "react";
import type { Product } from "@/types/database";
import {
  cartItemKey,
  clearCart as clearStoredCart,
  readCart,
  subscribeCart,
  writeCart,
  type CartItem,
} from "./cart-storage";

export interface AddItemOptions {
  variantId?: string | null;
  variantLabel?: string | null;
  /** Overrides the product price when a specific pack variant is chosen. */
  price?: number;
  /** Overrides the stock cap when a specific pack variant is chosen. */
  stock?: number;
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setItems(readCart());
    setHydrated(true);
    return subscribeCart(() => {
      setItems(readCart());
    });
  }, []);

  const addItem = useCallback(
    (product: Product, options: AddItemOptions = {}) => {
      const variantId = options.variantId ?? null;
      const variantLabel = options.variantLabel ?? null;
      const price = options.price ?? product.price;
      const stock = options.stock ?? product.stock;
      const key = cartItemKey({ productId: product.id, variantId });

      if (stock <= 0) return;

      const current = readCart();
      const existing = current.find((item) => cartItemKey(item) === key);

      if (existing) {
        if (existing.quantity >= stock) return;
        const updated = current.map((item) =>
          cartItemKey(item) === key
            ? { ...item, quantity: item.quantity + 1, price, stock }
            : item
        );
        writeCart(updated);
        setItems(updated);
      } else {
        const updated: CartItem[] = [
          ...current,
          {
            productId: product.id,
            variantId,
            variantLabel,
            name: product.name,
            price,
            image_url: product.image_url,
            stock,
            quantity: 1,
          },
        ];
        writeCart(updated);
        setItems(updated);
      }
    },
    []
  );

  const updateQuantity = useCallback((key: string, quantity: number) => {
    const current = readCart();
    const updated =
      quantity <= 0
        ? current.filter((item) => cartItemKey(item) !== key)
        : current.map((item) =>
            cartItemKey(item) === key
              ? { ...item, quantity: Math.min(quantity, item.stock) }
              : item
          );
    writeCart(updated);
    setItems(updated);
  }, []);

  const removeItem = useCallback((key: string) => {
    const current = readCart();
    const updated = current.filter((item) => cartItemKey(item) !== key);
    writeCart(updated);
    setItems(updated);
  }, []);

  const clearCart = useCallback(() => {
    clearStoredCart();
    setItems([]);
  }, []);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const deliveryFee = subtotal === 0 || subtotal >= 499 ? 0 : 49;
  const total = subtotal + deliveryFee;

  return {
    items,
    hydrated,
    totalCount,
    subtotal,
    deliveryFee,
    total,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };
}
