import { CalendarDays } from "lucide-react";
import { formatVisitDate, visitDateState } from "@/lib/format";

/** Shows a ticket's planned visit date, flagged when it's due today or overdue. */
export function VisitDateLine({
  ticket,
  className = "",
}: {
  ticket: { visitDate: string | null; status: string };
  className?: string;
}) {
  if (!ticket.visitDate) {
    return (
      <p className={`flex items-center gap-1.5 text-sm text-muted ${className}`}>
        <CalendarDays className="size-4 shrink-0" /> No date set
      </p>
    );
  }
  const state = visitDateState(ticket);
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold ${className}`}>
      <span className="flex items-center gap-1.5">
        <CalendarDays className={`size-4 shrink-0 ${state === "overdue" ? "text-red" : "text-muted"}`} />
        {formatVisitDate(ticket.visitDate)}
      </span>
      {state === "overdue" && <span className="rounded-md bg-red-soft px-1.5 py-0.5 text-xs text-red">Overdue</span>}
    </p>
  );
}
