import { TicketListView } from "@/components/TicketListView";

export default function OfficeTicketsPage() {
  return <TicketListView basePath="/office/tickets" canCreate />;
}
