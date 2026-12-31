"use client";

import { memo, useRef } from "react";
import Link from "next/link";
import type { Product } from "@/types/database";
import { formatPrice } from "@/lib/utils/format";

interface ProductCardProps {
  product: Product;
  onAdd: (product: Product, sourceEl?: HTMLElement | null) => void;
  priority?: boolean;
  index?: number;
}

export const ProductCard = memo(function ProductCard({
  product,
  onAdd,
  priority = false,
  index = 0,
}: ProductCardProps) {
  const isOutOfStock = product.stock <= 0;
  const imgRef = useRef<HTMLImageElement>(null);
  const productHref = `/products/${product.slug}`;
  const staggerMs = Math.min(index, 7) * 35;

  return (
    <article
      style={staggerMs > 0 ? { animationDelay: `${staggerMs}ms` } : undefined}
      className={`group relative bg-white border border-border rounded-xl overflow-hidden flex flex-col [contain:layout_style] animate-card-enter transition-shadow duration-200 hover:shadow-sm ${
        isOutOfStock ? "opacity-60 grayscale" : ""
      }`}
    >
      {isOutOfStock && (
        <span className="absolute right-2 top-2 z-10 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
          Sold out
        </span>
      )}
      <Link
        href={productHref}
        prefetch={false}
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-square w-full bg-background overflow-hidden"
      >
        <img
          ref={imgRef}
          src={product.image_url}
          alt={product.name}
          width={400}
          height={400}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover md:transition-transform md:duration-300 md:group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </Link>

      <div className="p-2.5 sm:p-4 flex flex-col gap-2">
        <h2 className="text-sm sm:text-base font-medium text-foreground truncate">
          <Link
            href={productHref}
            prefetch={false}
            className="transition-colors hover:text-accent"
          >
            {product.name}
          </Link>
        </h2>

        <p
          className={`text-xs font-medium ${
            isOutOfStock
              ? "text-muted"
              : product.stock <= 5
                ? "text-accent"
                : "text-muted"
          }`}
        >
          {isOutOfStock
            ? "Sold out"
            : product.stock <= 5
              ? `Only ${product.stock} left!`
              : `Stock: ${product.stock} left`}
        </p>

        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <span className="text-sm sm:text-base font-semibold text-foreground whitespace-nowrap">
            {formatPrice(product.price)}
          </span>

          {isOutOfStock ? (
            <span className="min-h-[44px] inline-flex items-center text-xs font-medium text-muted text-right">
              Sold out
            </span>
          ) : (
            <button
              type="button"
              aria-label={`Add ${product.name} to cart`}
              onClick={() => onAdd(product, imgRef.current)}
              className="shrink-0 min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-accent text-white text-sm font-medium hover:bg-accent-hover active:bg-accent-hover active:scale-95 transition-all"
            >
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
