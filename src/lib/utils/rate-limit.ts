import { createAdminClient } from "@/lib/supabase/admin";

interface RateLimitOptions {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}

export async function checkRateLimit({
  key,
  maxRequests,
  windowSeconds,
}: RateLimitOptions): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const admin = createAdminClient();
  const now = new Date();

  const { data: existing } = await admin
    .from("rate_limits")
    .select("count, window_start")
    .eq("key", key)
    .maybeSingle();

  if (!existing) {
    await admin.from("rate_limits").insert({
      key,
      count: 1,
      window_start: now.toISOString(),
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const windowStart = new Date(existing.window_start);
  const elapsedSeconds = (now.getTime() - windowStart.getTime()) / 1000;

  if (elapsedSeconds >= windowSeconds) {
    await admin
      .from("rate_limits")
      .update({ count: 1, window_start: now.toISOString() })
      .eq("key", key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSeconds = Math.ceil(windowSeconds - elapsedSeconds);
    return { allowed: false, retryAfterSeconds };
  }

  const { data: updated } = await admin
    .from("rate_limits")
    .update({ count: existing.count + 1 })
    .eq("key", key)
    .eq("count", existing.count)
    .select("count")
    .maybeSingle();

  if (!updated) {
    // Concurrent request modified the counter; fail closed if near limit
    if (existing.count + 1 >= maxRequests) {
      return { allowed: false, retryAfterSeconds: Math.ceil(windowSeconds - elapsedSeconds) };
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIp(request: Request): string {
  // Prefer x-real-ip set by trusted reverse proxies (e.g. Vercel)
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    return parts[parts.length - 1] ?? "unknown";
  }
  return "unknown";
}
