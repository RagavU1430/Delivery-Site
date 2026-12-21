import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-artisanal flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] bg-white/95 backdrop-blur-[2px] border border-border rounded-xl p-6 sm:p-8 text-center">
        <p className="text-sm font-medium tracking-widest text-accent uppercase">
          404
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-foreground">
          Page not found
        </h1>
        <p className="mt-3 text-base text-muted">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Link href="/products" className="block">
            <Button fullWidth>Back to products</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
