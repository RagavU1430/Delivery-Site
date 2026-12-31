"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";

export type SortOption = "newest" | "price_asc" | "price_desc";

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  inStockOnly: boolean;
  onInStockChange: (value: boolean) => void;
  onReset: () => void;
}

export function FilterDrawer({
  open,
  onClose,
  sortBy,
  onSortChange,
  inStockOnly,
  onInStockChange,
  onReset,
}: FilterDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-foreground/30 backdrop-blur-[2px] animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label="Filter and sort products"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-[min(100vw,20rem)] bg-background h-full border-l border-border px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 flex flex-col justify-between overflow-y-auto animate-drawer-in">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-border">
            <h2 className="font-serif text-xl font-semibold text-foreground">
              Filter &amp; Sort
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filter drawer"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-foreground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <p className="text-sm font-medium text-foreground mb-3">Sort by</p>
              <div className="space-y-2">
                {[
                  { value: "newest", label: "Newest" },
                  { value: "price_asc", label: "Price: Low to High" },
                  { value: "price_desc", label: "Price: High to Low" },
                ].map((option) => (
                  <label
                    key={option.value}
                    className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl bg-white border border-border cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="sortBy"
                      checked={sortBy === option.value}
                      onChange={() => onSortChange(option.value as SortOption)}
                      className="h-4 w-4 accent-[#B5573A]"
                    />
                    <span className="text-base text-foreground">
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between min-h-[44px] px-3 rounded-xl bg-white border border-border cursor-pointer">
                <span className="text-base text-foreground">In stock only</span>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => onInStockChange(e.target.checked)}
                  className="h-4 w-4 accent-[#B5573A]"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex gap-3">
          <Button type="button" variant="outline" fullWidth onClick={onReset}>
            Reset
          </Button>
          <Button type="button" fullWidth onClick={onClose}>
            Apply
          </Button>
        </div>
      </div>
    </div>
  );
}
