import { Clock } from "lucide-react";
import { formatSlot, slotState } from "@/lib/format";

/** Shows a ticket's visit time, flagged when it's due now or already late. */
export function SlotLine({
  ticket,
  className = "",
}: {
  ticket: { slotStart: string | null; slotEnd: string | null; status: string };
  className?: string;
}) {
  if (!ticket.slotStart || !ticket.slotEnd) {
    return (
      <p className={`flex items-center gap-1.5 text-sm text-muted ${className}`}>
        <Clock className="size-4 shrink-0" /> No fixed time
      </p>
    );
  }
  const state = slotState(ticket);
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold ${className}`}>
      <span className="flex items-center gap-1.5">
        <Clock className={`size-4 shrink-0 ${state === "late" ? "text-red" : "text-muted"}`} />
        {formatSlot(ticket.slotStart, ticket.slotEnd)}
      </span>
      {state === "late" && <span className="rounded-md bg-red-soft px-1.5 py-0.5 text-xs text-red">Late</span>}
      {state === "now" && <span className="rounded-md bg-green-soft px-1.5 py-0.5 text-xs text-green">Due now</span>}
    </p>
  );
}
