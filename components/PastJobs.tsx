import { History } from "lucide-react";
import type { PastJob } from "@/lib/data/field";
import { formatOpticalPower, unitLabel } from "@/lib/format";
import { TypeTag } from "@/components/StatusBadge";
import { Card } from "@/components/ui";

function closedOn(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** A customer's earlier completed jobs, newest first. */
export function PastJobList({ jobs }: { jobs: PastJob[] }) {
  if (jobs.length === 0) {
    return (
      <Card className="flex items-center gap-3 p-4 text-[15px] text-muted">
        <History className="size-5 shrink-0" /> No previous jobs for this customer.
      </Card>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3">
      {jobs.map((j) => (
        <Card key={j.id} className="min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className="font-semibold tabular-nums">{j.ticketNo}</span>
              <TypeTag type={j.type} />
            </span>
            <span className="shrink-0 text-sm text-muted">{closedOn(j.closedAt)}</span>
          </div>
          {j.title && <p className="mt-1 text-[15px] font-medium">{j.title}</p>}
          {j.note && <p className="mt-1 text-[15px] leading-relaxed text-muted">{j.note}</p>}
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
            <span>
              {j.items.length === 0
                ? "No items"
                : j.items.map((i) => `${i.name} ${i.quantity} ${unitLabel[i.unit]}`).join(", ")}
            </span>
            {j.opticalPower !== null && <span className="tabular-nums">{formatOpticalPower(j.opticalPower)}</span>}
            {j.by && <span>{j.by}</span>}
          </p>
        </Card>
      ))}
    </div>
  );
}
