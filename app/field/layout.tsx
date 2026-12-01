import { AppShell } from "@/components/AppShell";

// Later: check the Supabase session here and allow only field_staff.
export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return <AppShell section="field">{children}</AppShell>;
}
