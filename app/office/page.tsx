import { TicketListView } from "@/components/TicketListView";
import { OfficeDayBar } from "@/components/OfficeDay";

export default function OfficeTicketsPage() {
  return <TicketListView basePath="/office/tickets" canCreate bsnlSync top={<OfficeDayBar />} />;
}
