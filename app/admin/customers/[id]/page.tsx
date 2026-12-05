import { CustomerDetailView } from "@/components/CustomerDetailView";

// Admins don't create tickets, so there's no New ticket button here.
export default function AdminCustomerPage() {
  return <CustomerDetailView basePath="/admin/customers" ticketBasePath="/admin/tickets" />;
}
