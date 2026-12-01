import { AppShell } from "@/components/AppShell";

// Later: check the Supabase session here and allow office_staff and admin.
export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  return <AppShell section="office">{children}</AppShell>;
}
