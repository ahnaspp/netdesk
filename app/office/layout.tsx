import { AppShell } from "@/components/AppShell";
import { OfficeDay } from "@/components/OfficeDay";

// Later: check the Supabase session here and allow office_staff and admin.
export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell section="office">
      <OfficeDay>{children}</OfficeDay>
    </AppShell>
  );
}
