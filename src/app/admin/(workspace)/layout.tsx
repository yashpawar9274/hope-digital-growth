import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminShell from "../admin-shell";
import "../admin-shell.css";

export const dynamic = "force-dynamic";

export default async function AdminWorkspaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && authError.message !== "Auth session missing!") throw authError;
  if (!user) redirect("/admin/login");

  const { data: profile, error } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (!profile) {
    return <AdminShell><section className="admin-card"><h2>Admin access not enabled</h2><p>This Supabase account is not listed in the admin_users table. Ask the project owner to authorize it.</p></section></AdminShell>;
  }
  return <AdminShell>{children}</AdminShell>;
}
