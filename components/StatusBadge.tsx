import type { TicketStatus } from "@/lib/types";
import { officeStatusLabel, statusLabel } from "@/lib/format";

const styles: Record<TicketStatus, string> = {
  open: "bg-amber-soft text-amber-ink",
  assigned: "bg-primary-soft text-primary",
  in_progress: "bg-primary text-primary-ink",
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

export function ItemsPendingBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-amber-ink">
      Add items used
    </span>
  );
}
