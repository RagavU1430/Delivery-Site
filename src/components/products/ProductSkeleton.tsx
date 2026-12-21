export function ProductSkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="bg-white border border-border rounded-xl overflow-hidden animate-pulse"
        >
          <div className="aspect-square w-full bg-border/50" />
          <div className="p-2.5 sm:p-4 space-y-3">
            <div className="h-4 w-3/4 rounded bg-border/60" />
            <div className="flex items-center justify-between">
              <div className="h-4 w-14 rounded bg-border/60" />
              <div className="h-11 w-16 rounded-xl bg-border/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
