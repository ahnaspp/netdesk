import type { TicketStatus, TicketType } from "@/lib/types";
import { officeStatusLabel, statusLabel, typeLabel } from "@/lib/format";

const styles: Record<TicketStatus, string> = {
  open: "bg-amber-soft text-amber-ink",
  assigned: "bg-primary-soft text-primary",
  in_progress: "bg-primary text-primary-ink",
  revisit: "bg-violet-soft text-violet",
  completed: "bg-green-soft text-green",
  cancelled: "bg-surface-2 text-muted line-through",
};

export function StatusBadge({ status, view = "field" }: { status: TicketStatus; view?: "field" | "office" }) {
  const label = view === "office" ? officeStatusLabel[status] : statusLabel[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {status === "in_progress" && (
        <span className="size-1.5 rounded-full bg-current [animation:live-pulse_1.6s_ease-in-out_infinite]" />
      )}
      {label}
    </span>
  );
}

/** Status of an enquiry: open, closed or converted to an installation. */
export function EnquiryStatusBadge({ ticket }: { ticket: { status: TicketStatus; convertedTo: string | null } }) {
  const [label, cls] =
    ticket.status === "open"
      ? ["Open", "bg-amber-soft text-amber-ink"]
      : ticket.convertedTo
        ? ["Converted", "bg-primary-soft text-primary"]
        : ticket.status === "cancelled"
          ? ["Cancelled", "bg-surface-2 text-muted line-through"]
          : ["Closed", "bg-green-soft text-green"];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

/** Complaint or Installation tag for field staff cards. */
export function TypeTag({ type }: { type: TicketType }) {
  const cls =
    type === "complaint"
      ? "border-red/30 text-red"
      : type === "installation"
        ? "border-primary/30 text-primary"
        : type === "provision"
          ? "border-orange-500/40 text-orange-700 dark:text-orange-300"
          : "border-line text-muted";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {typeLabel[type]}
    </span>
  );
}
