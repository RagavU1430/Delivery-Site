"use client";

import { memo, useRef } from "react";
import type { Product } from "@/types/database";
import { formatPrice } from "@/lib/utils/format";

interface ProductCardProps {
  product: Product;
  onAdd: (product: Product, sourceEl?: HTMLElement | null) => void;
}

export const ProductCard = memo(function ProductCard({
  product,
  onAdd,
}: ProductCardProps) {
  const isOutOfStock = product.stock <= 0;
  const imgRef = useRef<HTMLImageElement>(null);

  return (
    <article className="bg-white border border-border rounded-xl overflow-hidden flex flex-col">
      <div className="aspect-square w-full bg-background overflow-hidden">
        <img
          ref={imgRef}
          src={product.image_url}
          alt={product.name}
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="p-2.5 sm:p-4 flex flex-col gap-2">
        <h2 className="text-sm sm:text-base font-medium text-foreground truncate">
          {product.name}
        </h2>

        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <span className="text-sm sm:text-base font-semibold text-foreground whitespace-nowrap">
            {formatPrice(product.price)}
          </span>

          {isOutOfStock ? (
            <span className="min-h-[44px] inline-flex items-center text-xs font-medium text-muted text-right">
              Out of stock
            </span>
          ) : (
            <button
              type="button"
              aria-label={`Add ${product.name} to cart`}
              onClick={() => onAdd(product, imgRef.current)}
              className="shrink-0 min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-accent text-white text-sm font-medium hover:bg-accent-hover active:bg-accent-hover transition-colors"
            >
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
