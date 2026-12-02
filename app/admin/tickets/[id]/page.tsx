import { TicketManageView } from "@/components/TicketManageView";

// Admins open tickets from a staff member's page; Back returns there.
export default function AdminTicketPage() {
  return <TicketManageView backHref="/admin" />;
}
