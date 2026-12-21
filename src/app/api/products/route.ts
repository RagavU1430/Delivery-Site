import { NextResponse } from "next/server";
import {
  getCachedProducts,
  normalizeProductQuery,
  type ProductSort,
} from "@/lib/catalogue";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sortParam = searchParams.get("sort");

  const query = normalizeProductQuery({
    categoryId: searchParams.get("category"),
    search: searchParams.get("q") || "",
    sort: (sortParam as ProductSort | null) || "newest",
    inStockOnly: searchParams.get("inStock") === "1",
    offset: Number(searchParams.get("offset")) || 0,
    limit: Number(searchParams.get("limit")) || 8,
  });

  const result = await getCachedProducts(query);

  return NextResponse.json(result, {
    headers: {
      // Inventory is time-sensitive; the server catalogue cache is invalidated
      // after orders and admin edits, so do not let an HTTP cache hide it.
      "Cache-Control": "no-store",
    },
  });
}
