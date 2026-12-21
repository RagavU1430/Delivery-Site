import Link from "next/link";
import { Leaf } from "lucide-react";

const POLICY_LINKS = [
  { href: "/policies/shipping", label: "Shipping" },
  { href: "/policies/refunds", label: "Returns & Refunds" },
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/terms", label: "Terms" },
];

const SHOP_LINKS = [
  { href: "/products", label: "Shop all products" },
  { href: "/cart", label: "Your cart" },
  { href: "/orders", label: "Your orders" },
  { href: "/feedback", label: "Share feedback" },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-white/70">
      <div className="mx-auto max-w-6xl px-3 sm:px-4 py-8 sm:py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-2">
            <Link
              href="/products"
              className="font-serif text-2xl font-semibold text-foreground tracking-tight"
            >
              Sirunalli
            </Link>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
              Homemade pickles, snacks and spice powders, made in small batches
              in a home kitchen in Tamil Nadu and shipped across India.
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted">
              <Leaf className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Made in small batches, always.
            </p>
          </div>

          <nav aria-label="Shop links">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Shop
            </h2>
            <ul className="mt-3 space-y-1">
              {SHOP_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-[36px] items-center text-sm text-foreground hover:text-accent transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Policy links">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Policies
            </h2>
            <ul className="mt-3 space-y-1">
              {POLICY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-[36px] items-center text-sm text-foreground hover:text-accent transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 pt-5 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-muted">
          <p>© {new Date().getFullYear()} Sirunalli. All rights reserved.</p>
          <p>Cash on Delivery · UPI on Delivery</p>
        </div>
      </div>
    </footer>
  );
}
