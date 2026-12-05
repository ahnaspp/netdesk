import { CustomerDetailView } from "@/components/CustomerDetailView";

export default function OfficeCustomerPage() {
  return (
    <CustomerDetailView basePath="/office/customers" ticketBasePath="/office/tickets" newTicketHref="/office/tickets/new" />
  );
}
