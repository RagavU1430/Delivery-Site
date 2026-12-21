"use client";

import { useCallback, useEffect, useState } from "react";
import type { Product } from "@/types/database";
import {
  clearCart as clearStoredCart,
  readCart,
  subscribeCart,
  writeCart,
  type CartItem,
} from "./cart-storage";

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

  const addItem = useCallback((product: Product) => {
    const current = readCart();
    const existing = current.find((item) => item.productId === product.id);
    if (existing) {
      if (existing.quantity >= product.stock) return;
      const updated = current.map((item) =>
        item.productId === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
      writeCart(updated);
      setItems(updated);
    } else {
      if (product.stock <= 0) return;
      const updated: CartItem[] = [
        ...current,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          image_url: product.image_url,
          stock: product.stock,
          quantity: 1,
        },
      ];
      writeCart(updated);
      setItems(updated);
    }
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const current = readCart();
    const updated =
      quantity <= 0
        ? current.filter((item) => item.productId !== productId)
        : current.map((item) =>
            item.productId === productId
              ? { ...item, quantity: Math.min(quantity, item.stock) }
              : item
          );
    writeCart(updated);
    setItems(updated);
  }, []);

  const removeItem = useCallback((productId: string) => {
    const current = readCart();
    const updated = current.filter((item) => item.productId !== productId);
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
