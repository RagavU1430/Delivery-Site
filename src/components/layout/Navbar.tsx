"use client";

import Link from "next/link";
import { Package, Search, ShieldCheck, ShoppingBag, User } from "lucide-react";

interface NavbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  cartCount: number;
  isLoggedIn: boolean;
  isAdmin?: boolean;
}

export function Navbar({
  search,
  onSearchChange,
  cartCount,
  isLoggedIn,
  isAdmin = false,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
      <div className="mx-auto max-w-6xl px-3 sm:px-4 py-3">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/products"
            className="font-serif text-2xl font-semibold text-foreground tracking-tight shrink-0"
          >
            Sirunalli
          </Link>

          {/* Desktop search */}
          <div className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search homemade products..."
                aria-label="Search products"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                className="w-full min-h-[44px] rounded-xl bg-white border border-border pl-10 pr-4 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Link
              href="/cart"
              aria-label={`Cart with ${cartCount} items`}
              className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 active:scale-95 transition-all"
            >
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[11px] font-semibold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {isLoggedIn ? (
              <>
                {isAdmin && (
                  <Link
                    href="/admin"
                    aria-label="Admin console"
                    title="Admin console"
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-accent hover:bg-accent/10 transition-colors"
                  >
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </Link>
                )}
                <Link
                  href="/orders"
                  aria-label="Your orders"
                  title="Orders"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 active:scale-95 transition-all"
                >
                  <Package className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link
                  href="/profile"
                  aria-label="Your profile"
                  title="Profile"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 active:scale-95 transition-all"
                >
                  <User className="h-5 w-5" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                aria-label="Log in"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 transition-colors"
              >
                <User className="h-5 w-5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {/* Mobile search row */}
        <div className="mt-3 md:hidden">
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search homemade products..."
              aria-label="Search products"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              className="w-full min-h-[44px] rounded-xl bg-white border border-border pl-10 pr-4 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
