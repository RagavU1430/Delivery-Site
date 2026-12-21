import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminConsole from "@/components/admin/AdminConsole";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email || user.email.toLowerCase() !== adminEmail) {
    notFound();
  }

  return <AdminConsole />;
}
