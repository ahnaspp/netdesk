"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useJobsLive } from "@/lib/useJobsLive";
import { ArrowRightLeft, CheckCircle2, ChevronRight, MapPin, Phone, UserRound } from "lucide-react";
import {
  addFollowUp,
  assignTicket,
  cancelTicket,
  closeEnquiry,
  correctTicketItems,
  getFieldStaff,
  getItems,
  getOfficeTicket,
  updateVisitDate,
  type FieldStaffOption,
  type OfficeTicketDetail,
} from "@/lib/data/office";
import { dateKeyFromToday, formatDateTime, formatOpticalPower, formatVisitDate, planLabel, ticketContact, typeLabel, unitLabel } from "@/lib/format";
import type { Item } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { EnquiryStatusBadge, StatusBadge } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { Row, VisitCard } from "@/components/TicketParts";
import { BsnlPanel } from "@/components/Bsnl";
import { LocationBadge } from "@/components/CustomerListView";
import { StaffPicker } from "@/components/StaffPicker";
import { VisitDatePicker } from "@/components/VisitDatePicker";
import { FollowUpLine, VisitDateLine } from "@/components/VisitDateLine";
import { BottomSheet } from "@/components/BottomSheet";
import { ItemsEditor, readQuantities, type ItemQuantities } from "@/components/ItemsEditor";
import { Button, Card, ErrorNote, SectionTitle } from "@/components/ui";

/**
 * A job (complaint or installation) or an enquiry, for office staff and
 * admins. Jobs: assign, change visit date, cancel, correct items. Enquiries:
 * follow-ups, close, and (office staff) convert to an installation.
 */
export function TicketManageView({ backHref, canCreate }: { backHref: string; canCreate?: boolean }) {
  return (
    <Suspense>
      <TicketManage backHref={backHref} canCreate={canCreate} />
    </Suspense>
  );
}

type Sheet = "assign" | "cancel" | "date" | "items" | "follow" | "close" | null;

function TicketManage({ backHref, canCreate }: { backHref: string; canCreate?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const created = useSearchParams().get("created") === "1";
  const [ticket, setTicket] = useState<OfficeTicketDetail | null | undefined>(undefined);
  const [staff, setStaff] = useState<FieldStaffOption[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [datePick, setDatePick] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [qty, setQty] = useState<ItemQuantities>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const t = await getOfficeTicket(id);
    setTicket(t);
    if (t && t.type !== "enquiry" && t.customer) setStaff(await getFieldStaff(t.customer.areaId ?? undefined));
  }, [id]);

  useEffect(() => {
    load();
    getItems().then(setItems);
  }, [load]);
  // Field staff started or finished work, or someone else changed this job: show it.
  useJobsLive(useCallback((ids: string[] | null) => {
    if (!ids || ids.includes(id)) load();
  }, [id, load]));

  const open = (s: Sheet) => {
    setError(null);
    setSheet(s);
  };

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
        <PageHeader title="Job" backHref={backHref} wide />
        <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
          <div className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }
  if (ticket === null) {
    return (
      <>
        <PageHeader title="Not found" backHref={backHref} wide />
        <p className="mx-auto max-w-6xl px-6 pt-8 text-muted">This doesn&rsquo;t exist or was removed.</p>
      </>
    );
  }

  const { customer } = ticket;
  const contact = ticketContact(ticket);
  const isEnquiry = ticket.type === "enquiry";
  const today = dateKeyFromToday(0);
  const ticketsPath = `${backHref}/tickets`;
  const banner =
    notice ??
    (created
      ? isEnquiry
        ? ticket.status === "open"
          ? `${ticket.ticketNo} created.`
          : `${ticket.ticketNo} saved and closed.`
        : ticket.assignee
          ? `${ticket.ticketNo} created and assigned to ${ticket.assignee.fullName}.`
          : `${ticket.ticketNo} created. It's waiting in Unassigned.`
      : null);

  // ---- Shared: customer / prospect card ----------------------------------
  const customerCard = (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <TicketTypeIcon type={ticket.type} size="lg" />
        <div className="min-w-0">
          <p className="text-xl font-semibold leading-tight">{contact.name}</p>
          <p className="mt-1 font-mono text-[17px] tabular-nums">{contact.subline}</p>
        </div>
      </div>
      {(contact.address || ticket.area) && (
        <p className="mt-4 flex items-start gap-2 text-[15px]">
          <MapPin className="mt-0.5 size-[18px] shrink-0 text-muted" />
          <span>
            {contact.address}
            {contact.address && ticket.area && <span className="text-muted">, </span>}
            {ticket.area && <span className="text-muted">{ticket.area.name}</span>}
          </span>
        </p>
      )}
      {contact.phone && (
        <a href={`tel:${contact.phone}`} className="mt-2 flex items-center gap-2 text-[15px] font-medium text-primary">
          <Phone className="size-[18px]" /> {contact.phone}
        </a>
      )}
      {!isEnquiry && customer && (
        <div className="mt-2">
          <LocationBadge saved={Boolean(customer.location)} />
        </div>
      )}
      {customer && (
        <Link
          href={`${backHref}/customers/${customer.id}`}
          className="-mx-4 -mb-4 mt-4 flex min-h-12 items-center justify-between border-t border-line px-4 text-[15px] font-semibold text-primary active:bg-surface-2"
        >
          View customer
          <ChevronRight className="size-5" />
        </Link>
      )}
    </Card>
  );

  const linkedRow = ticket.linked && (
    <Link
      href={`${ticketsPath}/${ticket.linked.id}`}
      className="flex min-h-12 items-center justify-between px-4 text-[15px] active:bg-surface-2"
    >
      <span className="text-muted">{isEnquiry ? "Converted to" : "From enquiry"}</span>
      <span className="flex items-center gap-1 font-semibold text-primary">
        {ticket.linked.ticketNo} <ChevronRight className="size-4" />
      </span>
    </Link>
  );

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

        {isEnquiry ? (
          <div className="grid gap-x-6 lg:grid-cols-[1fr_340px]">
            {/* Status and actions */}
            <div className="lg:order-2">
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[15px] text-muted">Status</span>
                  <EnquiryStatusBadge ticket={ticket} />
                </div>
                {ticket.status === "open" && (
                  <>
                    <div className="mt-4 border-t border-line pt-4">
                      <p className="text-sm text-muted">Next follow-up</p>
                      <FollowUpLine ticket={ticket} label={false} className="mt-0.5 text-[15px]" />
                    </div>
                    <div className="mt-4 grid gap-2">
                      <Button
                        onClick={() => {
                          setNote("");
                          setDatePick(dateKeyFromToday(1));
                          open("follow");
                        }}
                      >
                        Add follow-up
                      </Button>
                      {canCreate && (
                        <Link
                          href={
                            customer
                              ? `${ticketsPath}/new?type=installation&customer=${customer.id}&from=${ticket.id}`
                              : `${ticketsPath}/new?type=installation&from=${ticket.id}`
                          }
                          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface font-semibold active:bg-surface-2"
                        >
                          <ArrowRightLeft className="size-5 text-primary" /> Convert to installation
                        </Link>
                      )}
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setNote("");
                          open("close");
                        }}
                      >
                        Close enquiry
                      </Button>
                    </div>
                  </>
                )}
              </Card>
              <Card className="mt-4 divide-y divide-line">
                <Row label="Created" value={formatDateTime(ticket.createdAt)} />
                <Row label="Created by" value={ticket.createdByName} />
                {ticket.closedAt && <Row label={ticket.convertedTo ? "Converted" : "Closed"} value={formatDateTime(ticket.closedAt)} />}
                {linkedRow}
              </Card>
            </div>

            <div className="lg:order-1 lg:[&>h2:first-child]:mt-0">
              <SectionTitle>Customer</SectionTitle>
              {customerCard}

              <SectionTitle>Enquiry</SectionTitle>
              <Card className="px-4 py-3">
                <p className="text-[15px] leading-relaxed">{ticket.description}</p>
              </Card>

              <SectionTitle>History</SectionTitle>
              <Card className="divide-y divide-line">
                {ticket.notes.map((n) => (
                  <div key={n.id} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold">
                        {n.kind === "created" ? "Enquiry received" : n.kind === "follow_up" ? "Follow-up" : n.kind === "closed" ? "Closed" : "Converted"}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{formatDateTime(n.at)}</span>
                    </div>
                    {n.kind !== "created" && <p className="mt-1 text-[15px]">{n.note}</p>}
                    <p className="mt-1 text-xs text-muted">
                      {n.byName}
                      {n.nextDate && `, next follow-up ${formatVisitDate(n.nextDate)}`}
                    </p>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        ) : (
          <div className="grid gap-x-6 lg:grid-cols-[1fr_340px]">
            {/* Status and actions: first on phones, right column on desktop */}
            <div className="lg:order-2">
              <JobActions
                ticket={ticket}
                onAssign={() => {
                  setPick(ticket.assignedTo ?? staff.find((s) => s.areaId === customer?.areaId)?.id ?? null);
                  open("assign");
                }}
                onDate={() => {
                  // An overdue date can't be picked again, so start from today.
                  setDatePick(ticket.visitDate && ticket.visitDate >= today ? ticket.visitDate : today);
                  open("date");
                }}
                onCancel={() => open("cancel")}
              />
              <Card className="mt-4 divide-y divide-line">
                <Row label="Created" value={formatDateTime(ticket.createdAt)} />
                <Row label="Created by" value={ticket.createdByName} />
                {ticket.closedAt && (
                  <Row label={ticket.status === "cancelled" ? "Cancelled" : "Completed"} value={formatDateTime(ticket.closedAt)} />
                )}
                {linkedRow}
              </Card>
            </div>

            <div className="lg:order-1 lg:[&>h2:first-child]:mt-0">
              <SectionTitle>Customer</SectionTitle>
              {customerCard}

              <SectionTitle>Details</SectionTitle>
              <Card className="divide-y divide-line">
                {ticket.issueType && <Row label="Complaint type" value={ticket.issueType.name} />}
                {ticket.plan && <Row label="Plan" value={planLabel(ticket.plan)} />}
                {ticket.description && (
                  <div className="px-4 py-3">
                    <p className="text-sm text-muted">Description</p>
                    <p className="mt-1 text-[15px] leading-relaxed">{ticket.description}</p>
                  </div>
                )}
                {ticket.opticalPower !== null && <Row label="Optical power" value={formatOpticalPower(ticket.opticalPower)} strong />}
              </Card>

              {ticket.bsnl && (
                <>
                  <SectionTitle>BSNL order</SectionTitle>
                  <BsnlPanel bsnl={ticket.bsnl} jobStatus={ticket.status} customer={ticket.customer} />
                </>
              )}

              {(ticket.items.length > 0 || ticket.status === "completed") && (
                <>
                  <div className="mb-2 mt-6 flex items-center justify-between px-1">
                    <h2 className="text-[15px] font-semibold text-muted">Items used</h2>
                    {ticket.status === "completed" && (
                      <button
                        type="button"
                        onClick={() => {
                          setQty(Object.fromEntries(ticket.items.map((i) => [i.itemId, String(i.quantity)])));
                          open("items");
                        }}
                        className="min-h-9 rounded-lg px-2 text-[15px] font-semibold text-primary active:bg-primary-soft"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  {ticket.items.length === 0 ? (
                    <Card className="p-4 text-[15px] text-muted">No items used</Card>
                  ) : (
                    <Card className="divide-y divide-line">
                      {ticket.items.map((ti) => (
                        <Row key={ti.id} label={ti.item.name} value={`${ti.quantity} ${unitLabel[ti.item.unit]}`} strong />
                      ))}
                    </Card>
                  )}
                  {ticket.itemsEditedAt && (
                    <p className="mt-2 px-1 text-xs text-muted">
                      Edited by {ticket.itemsEditedByName}, {formatDateTime(ticket.itemsEditedAt)}
                    </p>
                  )}
                </>
              )}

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
            </div>
          </div>
        )}
      </div>

      {/* ---- Job sheets ---- */}
      <BottomSheet open={sheet === "assign"} onClose={() => !busy && setSheet(null)} title={ticket.assignee ? "Reassign" : "Assign field staff"}>
        <StaffPicker staff={staff} areaId={customer?.areaId ?? ""} areaName={ticket.area?.name ?? ""} value={pick} onChange={setPick} />
        <SheetError show={sheet === "assign"} error={error} />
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
        <SheetError show={sheet === "date"} error={error} />
        <Button className="mt-4 w-full" loading={busy} onClick={() => run(() => updateVisitDate(id, datePick), "Visit date updated.")}>
          Save visit date
        </Button>
      </BottomSheet>

      <BottomSheet open={sheet === "cancel"} onClose={() => !busy && setSheet(null)} title="Cancel this job?">
        <p className="text-[15px] text-muted">This can&rsquo;t be undone.</p>
        <SheetError show={sheet === "cancel"} error={error} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setSheet(null)} disabled={busy}>
            Keep job
          </Button>
          <Button variant="danger" loading={busy} onClick={() => run(() => cancelTicket(id), "Job cancelled.")}>
            Cancel job
          </Button>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "items"} onClose={() => !busy && setSheet(null)} title="Edit items used">
        <ItemsEditor items={items} value={qty} onChange={setQty} />
        <SheetError show={sheet === "items"} error={error} />
        <Button
          className="mt-4 w-full"
          loading={busy}
          onClick={() => {
            const { rows, error: qtyError } = readQuantities(items, qty);
            if (qtyError) return setError(qtyError);
            run(() => correctTicketItems(id, rows), "Items updated.");
          }}
        >
          Save items
        </Button>
      </BottomSheet>

      {/* ---- Enquiry sheets ---- */}
      <BottomSheet open={sheet === "follow"} onClose={() => !busy && setSheet(null)} title="Add follow-up">
        <label className="block">
          <span className="text-[15px] font-medium">Note</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            autoFocus
            placeholder="What the customer said"
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
          />
        </label>
        <p className="mb-2 mt-4 text-[15px] font-medium">Next follow-up</p>
        <VisitDatePicker value={datePick} onChange={setDatePick} />
        <SheetError show={sheet === "follow"} error={error} />
        <Button className="mt-4 w-full" loading={busy} onClick={() => run(() => addFollowUp(id, note, datePick), "Follow-up saved.")}>
          Save follow-up
        </Button>
      </BottomSheet>

      <BottomSheet open={sheet === "close"} onClose={() => !busy && setSheet(null)} title="Close enquiry?">
        <label className="block">
          <span className="text-[15px] font-medium">
            Note <span className="font-normal text-muted">(optional)</span>
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="e.g. Not interested for now"
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
          />
        </label>
        <SheetError show={sheet === "close"} error={error} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setSheet(null)} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => run(() => closeEnquiry(id, note), "Enquiry closed.")}>
            Close enquiry
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}

function SheetError({ show, error }: { show: boolean; error: string | null }) {
  if (!show || !error) return null;
  return (
    <div className="mt-3">
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

/** Status card for a complaint or installation: assignee, visit date and actions. */
function JobActions({
  ticket,
  onAssign,
  onDate,
  onCancel,
}: {
  ticket: OfficeTicketDetail;
  onAssign: () => void;
  onDate: () => void;
  onCancel: () => void;
}) {
  const canChange = ticket.status === "open" || ticket.status === "assigned" || ticket.status === "revisit";
  return (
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

      <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">Visit date</p>
          <VisitDateLine ticket={ticket} className="mt-0.5 text-[15px]" />
        </div>
        {canChange && (
          <button type="button" onClick={onDate} className="min-h-10 shrink-0 rounded-lg px-3 font-semibold text-primary active:bg-primary-soft">
            Change
          </button>
        )}
      </div>

      {canChange && (
        <div className="mt-4 grid gap-2">
          <Button onClick={onAssign}>{ticket.assignee ? "Reassign" : "Assign field staff"}</Button>
          <Button variant="danger-ghost" onClick={onCancel}>
            Cancel job
          </Button>
        </div>
      )}
      {ticket.status === "in_progress" && (
        <p className="mt-4 text-sm text-muted">{ticket.assignee?.fullName.split(" ")[0]} is onsite.</p>
      )}
    </Card>
  );
}
