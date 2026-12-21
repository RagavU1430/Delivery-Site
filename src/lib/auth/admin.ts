/**
 * Admin allow-list helpers. `ADMIN_EMAIL` is the primary admin address and
 * `ADMIN_EMAILS` can hold a comma-separated list of additional admins.
 * Both are compared case-insensitively.
 */
export function getAdminEmails(): string[] {
  const raw = [process.env.ADMIN_EMAIL ?? "", process.env.ADMIN_EMAILS ?? ""];
  const emails = raw
    .flatMap((value) => value.split(","))
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set(emails));
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
