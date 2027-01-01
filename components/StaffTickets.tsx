"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, ClipboardList, MapPin } from "lucide-react";
import { getStaffTickets } from "@/lib/data/admin";
import { dateKeyFromToday, formatTime, planLabel, ticketContact, timeAgo, toDateKey } from "@/lib/format";
import type { TicketSummary } from "@/lib/types";
import { StatusBadge, TypeTag } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { VisitDateLine } from "@/components/VisitDateLine";
import { EmptyState, SectionTitle, SkeletonList } from "@/components/ui";

type View = "active" | "completed";

/**
 * A field staff member's tickets as admins see them: what they're doing now,
 * what's still to do, and finished jobs (with those missing items flagged).
 */
export function StaffTickets({ staffId, firstName }: { staffId: string; firstName: string }) {
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);
  const [view, setView] = useState<View>("active");

  useEffect(() => {
    getStaffTickets(staffId).then(setTickets);
  }, [staffId]);

  const groups = useMemo(() => {
    const list = tickets ?? [];
    return {
      onsite: list.filter((t) => t.status === "in_progress"),
      // Same order as the field staff's own list: earliest visit date first.
      todo: list
        .filter((t) => t.status === "assigned" || t.status === "revisit")
        .sort(
          (a, b) =>
            (a.visitDate ?? "9999").localeCompare(b.visitDate ?? "9999") ||
            a.createdAt.localeCompare(b.createdAt),
        ),
      completed: list
        .filter((t) => t.status === "completed")
        .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? "")),
    };
  }, [tickets]);

  const today = dateKeyFromToday(0);
  const doneToday = groups.completed.filter((t) => t.closedAt && toDateKey(new Date(t.closedAt)) === today).length;
  const activeCount = groups.onsite.length + groups.todo.length;

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Onsite now" value={tickets ? groups.onsite.length : undefined} />
        <Stat label="To do" value={tickets ? groups.todo.length : undefined} />
        <Stat label="Done today" value={tickets ? doneToday : undefined} />
      </div>

      <div className="mt-4 grid grid-cols-2 rounded-xl bg-surface-2 p-1 lg:max-w-sm" role="tablist">
        {(
          [
            ["active", "Active", activeCount],
            ["completed", "Completed", groups.completed.length],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`min-h-10 rounded-lg text-[15px] font-semibold ${
              view === key ? "bg-surface text-ink shadow-sm" : "text-muted"
            }`}
          >
            {label}
            {tickets && <span className="ml-1.5 tabular-nums text-muted">{count}</span>}
          </button>
        ))}
      </div>

      {!tickets ? (
        <div className="mt-4">
          <SkeletonList count={2} />
        </div>
      ) : view === "active" ? (
        activeCount === 0 ? (
          <EmptyState
            icon={<ClipboardList className="size-8" />}
            title="No open jobs"
            body={`${firstName} has nothing assigned right now.`}
          />
        ) : (
          <>
            {groups.onsite.length > 0 && (
              <>
                <SectionTitle>Onsite now</SectionTitle>
                <List tickets={groups.onsite} />
              </>
            )}
            {groups.todo.length > 0 && (
              <>
                <SectionTitle>To do</SectionTitle>
                <List tickets={groups.todo} />
              </>
            )}
          </>
        )
      ) : groups.completed.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-8" />}
          title="Nothing completed yet"
          body={`Jobs ${firstName} completes will be listed here.`}
        />
      ) : (
        <div className="mt-4">
          <List tickets={groups.completed} />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: number | undefined; warn?: boolean }) {
  return (
    <div className={`rounded-2xl border px-3 py-2.5 ${warn ? "border-amber/40 bg-amber-soft" : "border-line bg-surface"}`}>
      <p className={`text-[13px] font-medium leading-tight ${warn ? "text-amber-ink" : "text-muted"}`}>{label}</p>
      <p className={`mt-0.5 text-2xl font-semibold tabular-nums ${warn ? "text-amber-ink" : ""}`}>
        {value === undefined ? <span className="inline-block h-7 w-8 animate-pulse rounded bg-surface-2" /> : value}
      </p>
    </div>
  );
}

function List({ tickets }: { tickets: TicketSummary[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {tickets.map((t) => (
        <TicketRow key={t.id} t={t} />
      ))}
    </div>
  );
}

function TicketRow({ t }: { t: TicketSummary }) {
  const open = t.status === "assigned" || t.status === "revisit" || t.status === "in_progress";
  return (
    <Link
      href={`/admin/tickets/${t.id}`}
      className={`flex min-w-0 gap-3 rounded-2xl border bg-surface p-4 active:bg-surface-2 lg:hover:bg-surface-2 ${
        t.status === "in_progress" ? "border-primary ring-1 ring-primary" : "border-line"
      }`}
    >
      <TicketTypeIcon type={t.type} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-muted">
              {t.ticketNo}
              {t.issueType ? `, ${t.issueType.name}` : t.plan ? `, ${planLabel(t.plan)}` : ""}
            </p>
            <p className="mt-0.5 truncate text-[17px] font-semibold">{ticketContact(t).name}</p>
          </div>
          <ChevronRight className="mt-3 size-5 shrink-0 text-muted/60" />
        </div>
        <p className="mt-0.5 font-mono text-sm tabular-nums text-ink/80">{ticketContact(t).subline}</p>
        <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <span className="line-clamp-1">
            {ticketContact(t).address}
            {t.area && `, ${t.area.name}`}
          </span>
        </p>
        {(t.status === "assigned" || t.status === "revisit") && <VisitDateLine ticket={t} className="mt-2" />}
        {t.status === "in_progress" && t.activeLog && (
          <p className="mt-2 text-sm font-semibold text-primary">Onsite since {formatTime(t.activeLog.startTime)}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <TypeTag type={t.type} />
          <StatusBadge status={t.status} view="office" />

          {!open && t.closedAt && <span className="text-xs text-muted">Closed {timeAgo(t.closedAt)}</span>}
        </div>
      </div>
    </Link>
  );
}
