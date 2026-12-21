import { createAdminClient } from "@/lib/supabase/admin";

interface AdminAuditInput {
  adminEmail: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
}

/**
 * Record an admin mutation in `admin_audit_log`. Audit failures are logged but
 * never block the action that succeeded.
 */
export async function logAdminAction({
  adminEmail,
  action,
  entity,
  entityId = null,
  details = null,
}: AdminAuditInput): Promise<void> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("admin_audit_log").insert({
      admin_email: adminEmail,
      action,
      entity,
      entity_id: entityId,
      details,
    });

    if (error) {
      console.error("Failed to write admin audit log:", error.message);
    }
  } catch (error) {
    console.error("Failed to write admin audit log:", error);
  }
}
