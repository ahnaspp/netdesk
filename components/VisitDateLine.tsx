import { CalendarDays, PhoneCall } from "lucide-react";
import { dateKeyFromToday, formatVisitDate, visitDateState } from "@/lib/format";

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

/** An open enquiry's next follow-up date, flagged when overdue. */
export function FollowUpLine({
  ticket,
  className = "",
  label = true,
}: {
  ticket: { followUpDate: string | null; status: string };
  className?: string;
  /** Show "Follow up:" before the date; off where a heading already says it. */
  label?: boolean;
}) {
  if (ticket.status !== "open" || !ticket.followUpDate) return null;
  const today = dateKeyFromToday(0);
  const overdue = ticket.followUpDate < today;
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold ${className}`}>
      <span className="flex items-center gap-1.5">
        <PhoneCall className={`size-4 shrink-0 ${overdue ? "text-red" : "text-muted"}`} />
        {label && "Follow up: "}
        {formatVisitDate(ticket.followUpDate)}
      </span>
      {overdue && <span className="rounded-md bg-red-soft px-1.5 py-0.5 text-xs text-red">Overdue</span>}
    </p>
  );
}
