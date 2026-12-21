"use client";

import type { Category } from "@/types/database";

interface CategoryChipsProps {
  categories: Category[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

export function CategoryChips({
  categories,
  selectedSlug,
  onSelect,
}: CategoryChipsProps) {
  return (
    <div
      className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
      role="tablist"
      aria-label="Product categories"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedSlug === "all"}
        onClick={() => onSelect("all")}
        className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors ${
          selectedSlug === "all"
            ? "bg-accent text-white border-accent"
            : "bg-white text-foreground border-border hover:bg-background"
        }`}
      >
        All
      </button>

      {categories.map((category) => {
        const isActive = selectedSlug === category.slug;
        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(category.slug)}
            className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors ${
              isActive
                ? "bg-accent text-white border-accent"
                : "bg-white text-foreground border-border hover:bg-background"
            }`}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
