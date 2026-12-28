import { TicketListView } from "@/components/TicketListView";

// Admins land here after signing in.
export default function AdminTicketsPage() {
  return <TicketListView basePath="/admin/tickets" staffFilter bsnlSync />;
}
