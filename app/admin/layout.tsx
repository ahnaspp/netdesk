import { AppShell } from "@/components/AppShell";

// Later: check the Supabase session here and allow only admin.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AppShell section="admin">{children}</AppShell>;
}
