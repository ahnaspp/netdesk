"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, MapPin, Phone, UserRound } from "lucide-react";
import {
  assignTicket,
  cancelTicket,
  getFieldStaff,
  getOfficeTicket,
  resolveEnquiry,
  updateVisitDate,
  type FieldStaffOption,
  type OfficeTicketDetail,
} from "@/lib/data/office";
import { formatDateTime, formatLandline, typeLabel, unitLabel } from "@/lib/format";
import { needsItems } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { Row, VisitCard } from "@/components/TicketParts";
import { LocationBadge } from "@/components/CustomerListView";
import { StaffPicker } from "@/components/StaffPicker";
import { VisitDatePicker } from "@/components/VisitDatePicker";
import { VisitDateLine } from "@/components/VisitDateLine";
import { dateKeyFromToday } from "@/lib/format";
import { BottomSheet } from "@/components/BottomSheet";
import { Button, Card, ErrorNote, SectionTitle } from "@/components/ui";

/**
 * Full ticket view with assign, reassign, change visit date, close enquiry
 * and cancel. Used by office staff and by admins (from a staff member's page).
 */
export function TicketManageView({ backHref }: { backHref: string }) {
  return (
    <Suspense>
      <TicketManage backHref={backHref} />
    </Suspense>
  );
}

function TicketManage({ backHref }: { backHref: string }) {
  const { id } = useParams<{ id: string }>();
  const created = useSearchParams().get("created") === "1";
  const [ticket, setTicket] = useState<OfficeTicketDetail | null | undefined>(undefined);
  const [staff, setStaff] = useState<FieldStaffOption[]>([]);
  const [sheet, setSheet] = useState<"assign" | "cancel" | "date" | null>(null);
  const [datePick, setDatePick] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const t = await getOfficeTicket(id);
    setTicket(t);
    if (t) setStaff(await getFieldStaff(t.customer.areaId));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setSheet(null);
      setNotice(done);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (ticket === undefined) {
    return (
      <>
        <PageHeader title="Ticket" backHref={backHref} wide />
        <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
          <div className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }
  if (ticket === null) {
    return (
      <>
        <PageHeader title="Ticket not found" backHref={backHref} wide />
        <p className="mx-auto max-w-6xl px-6 pt-8 text-muted">This ticket doesn&rsquo;t exist or was removed.</p>
      </>
    );
  }

  const { customer } = ticket;
  const canAssign = ticket.status === "open" || ticket.status === "assigned";
  const canCancel = canAssign;
  const canResolve = ticket.type === "enquiry" && canAssign;
  const banner =
    notice ??
    (created
      ? ticket.status === "completed"
        ? `${ticket.ticketNo} saved and closed.`
        : ticket.assignee
          ? `${ticket.ticketNo} created and assigned to ${ticket.assignee.fullName}.`
          : `${ticket.ticketNo} created. It's waiting in Unassigned.`
      : null);

  return (
    <>
      <PageHeader title={ticket.ticketNo} subtitle={typeLabel[ticket.type]} backHref={backHref} wide />

      <div className="mx-auto max-w-6xl px-4 pb-10 pt-4 lg:px-6">
        {banner && (
          <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green">
            <CheckCircle2 className="size-5 shrink-0" /> {banner}
          </p>
        )}
        {error && !sheet && (
          <div className="mb-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}

        <div className="grid gap-x-6 lg:grid-cols-[1fr_340px]">
          {/* Status and actions: first on phones, right column on desktop */}
          <div className="lg:order-2">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-[15px] text-muted">Status</span>
                <StatusBadge status={ticket.status} view="office" />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-muted">
                  <UserRound className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-muted">Assigned to</p>
                  <p className="truncate font-semibold">{ticket.assignee?.fullName ?? "Nobody yet"}</p>
                </div>
                {ticket.assignee && (
                  <a
                    href={`tel:${ticket.assignee.phone}`}
                    className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary"
                    aria-label={`Call ${ticket.assignee.fullName}`}
                  >
                    <Phone className="size-5" />
                  </a>
                )}
              </div>

              {ticket.type !== "enquiry" || ticket.assignee ? (
                <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted">Visit date</p>
                    <VisitDateLine ticket={ticket} className="mt-0.5 text-[15px]" />
                  </div>
                  {canAssign && (
                    <button
                      type="button"
                      onClick={() => {
                        // An overdue date can't be picked again, so start from today.
                        const today = dateKeyFromToday(0);
                        setDatePick(ticket.visitDate && ticket.visitDate >= today ? ticket.visitDate : today);
                        setError(null);
                        setSheet("date");
                      }}
                      className="min-h-10 shrink-0 rounded-lg px-3 font-semibold text-primary active:bg-primary-soft"
                    >
                      Change
                    </button>
                  )}
                </div>
              ) : null}

              {(canAssign || canResolve || canCancel) && (
                <div className="mt-4 grid gap-2">
                  {canAssign && (
                    <Button
                      onClick={() => {
                        setPick(ticket.assignedTo ?? staff.find((s) => s.areaId === customer.areaId)?.id ?? null);
                        setError(null);
                        setSheet("assign");
                      }}
                    >
                      {ticket.assignee ? "Reassign" : "Assign field staff"}
                    </Button>
                  )}
                  {canResolve && (
                    <Button variant="secondary" loading={busy && !sheet} onClick={() => run(() => resolveEnquiry(id), "Enquiry closed.")}>
                      Close enquiry
                    </Button>
                  )}
                  {canCancel && (
                    <Button variant="danger-ghost" onClick={() => { setError(null); setSheet("cancel"); }}>
                      Cancel ticket
                    </Button>
                  )}
                </div>
              )}
              {ticket.status === "in_progress" && (
                <p className="mt-4 text-sm text-muted">
                  {ticket.assignee?.fullName.split(" ")[0]} is on site. The ticket can be changed after the visit ends.
                </p>
              )}
            </Card>

            <Card className="mt-4 divide-y divide-line">
              <Row label="Created" value={formatDateTime(ticket.createdAt)} />
              <Row label="Created by" value={ticket.createdByName} />
              {ticket.closedAt && (
                <Row label={ticket.status === "cancelled" ? "Cancelled" : "Closed"} value={formatDateTime(ticket.closedAt)} />
              )}
            </Card>
          </div>

          <div className="lg:order-1 lg:[&>h2:first-child]:mt-0">
            <SectionTitle>Customer</SectionTitle>
            <Card className="p-4">
              <div className="flex items-start gap-3">
                <TicketTypeIcon type={ticket.type} size="lg" />
                <div className="min-w-0">
                  <p className="text-xl font-semibold leading-tight">{customer.name}</p>
                  <p className="mt-1 font-mono text-[17px] tabular-nums">{formatLandline(customer.customerId)}</p>
                </div>
              </div>
              <p className="mt-4 flex items-start gap-2 text-[15px]">
                <MapPin className="mt-0.5 size-[18px] shrink-0 text-muted" />
                <span>
                  {customer.address}
                  {ticket.area && <span className="text-muted">, {ticket.area.name}</span>}
                </span>
              </p>
              {customer.phone && (
                <a href={`tel:${customer.phone}`} className="mt-2 flex items-center gap-2 text-[15px] font-medium text-primary">
                  <Phone className="size-[18px]" /> {customer.phone}
                </a>
              )}
              <div className="mt-2">
                <LocationBadge saved={Boolean(customer.location)} />
              </div>
              <Link
                href={`${backHref}/customers/${customer.customerId}`}
                className="-mx-4 -mb-4 mt-4 flex min-h-12 items-center justify-between border-t border-line px-4 text-[15px] font-semibold text-primary active:bg-surface-2"
              >
                {customer.location ? "View customer" : "View customer to add a map location"}
                <ChevronRight className="size-5" />
              </Link>
            </Card>

            <SectionTitle>Request</SectionTitle>
            <Card className="divide-y divide-line">
              {ticket.issueType && <Row label="Complaint type" value={ticket.issueType.name} />}
              <div className="px-4 py-3">
                <p className="text-sm text-muted">Description</p>
                <p className="mt-1 text-[15px] leading-relaxed">{ticket.description}</p>
              </div>
            </Card>

            {ticket.workLogs.length > 0 && (
              <>
                <SectionTitle>Site visits</SectionTitle>
                <div className="space-y-3">
                  {ticket.workLogs.map((log) => (
                    <VisitCard key={log.id} log={log} />
                  ))}
                </div>
              </>
            )}

            {ticket.status === "completed" && ticket.type !== "enquiry" && (
              <>
                <SectionTitle>Items used</SectionTitle>
                {needsItems(ticket) ? (
                  <Card className="p-4 text-[15px] text-amber-ink">
                    Not added yet. {ticket.assignee?.fullName.split(" ")[0]} adds them at the end of the day.
                  </Card>
                ) : ticket.items.length === 0 ? (
                  <Card className="p-4 text-[15px] text-muted">No items were used on this job.</Card>
                ) : (
                  <Card className="divide-y divide-line">
                    {ticket.items.map((ti) => (
                      <Row key={ti.id} label={ti.item.name} value={`${ti.quantity} ${unitLabel[ti.item.unit]}`} strong />
                    ))}
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <BottomSheet open={sheet === "assign"} onClose={() => !busy && setSheet(null)} title={ticket.assignee ? "Reassign ticket" : "Assign field staff"}>
        <StaffPicker
          staff={staff}
          areaId={customer.areaId}
          areaName={ticket.area?.name ?? ""}
          value={pick}
          onChange={setPick}
        />
        {error && sheet === "assign" && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <Button
          className="mt-4 w-full"
          loading={busy}
          disabled={!pick || pick === ticket.assignedTo}
          onClick={() => {
            const name = staff.find((s) => s.id === pick)?.fullName ?? "";
            run(() => assignTicket(id, pick!), `Assigned to ${name}.`);
          }}
        >
          {ticket.assignee ? "Reassign" : "Assign"}
        </Button>
      </BottomSheet>

      <BottomSheet open={sheet === "date"} onClose={() => !busy && setSheet(null)} title="Change visit date">
        <VisitDatePicker value={datePick} onChange={setDatePick} />
        {error && sheet === "date" && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <Button
          className="mt-4 w-full"
          loading={busy}
          onClick={() => run(() => updateVisitDate(id, datePick), "Visit date updated.")}
        >
          Save visit date
        </Button>
      </BottomSheet>

      <BottomSheet open={sheet === "cancel"} onClose={() => !busy && setSheet(null)} title="Cancel this ticket?">
        <p className="text-[15px] text-muted">
          {ticket.assignee
            ? `It will be removed from ${ticket.assignee.fullName}'s list. This can't be undone.`
            : "The ticket will be closed. This can't be undone."}
        </p>
        {error && sheet === "cancel" && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setSheet(null)} disabled={busy}>
            Keep ticket
          </Button>
          <Button variant="danger" loading={busy} onClick={() => run(() => cancelTicket(id), "Ticket cancelled.")}>
            Cancel ticket
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
