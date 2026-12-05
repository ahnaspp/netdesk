"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  RotateCcw,
  Square,
} from "lucide-react";
import { finishWork, getTicket, startWork } from "@/lib/data/field";
import { directionsLink, getCurrentLocation, LocationError } from "@/lib/geo";
import { formatDateTime, formatElapsed, formatLandline, typeLabel, unitLabel } from "@/lib/format";
import type { TicketDetail } from "@/lib/types";
import { needsItems } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Row, VisitCard } from "@/components/TicketParts";
import { VisitDateLine } from "@/components/VisitDateLine";
import { StatusBadge } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button, Card, ErrorNote, SectionTitle } from "@/components/ui";

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<TicketDetail | null | undefined>(undefined);
  const [busy, setBusy] = useState<"start" | "finish" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);

  const load = useCallback(async () => setTicket(await getTicket(id)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const handleStart = async () => {
    setError(null);
    setBusy("start");
    try {
      const loc = await getCurrentLocation();
      await startWork(id, loc);
      await load();
    } catch (e) {
      setError(e instanceof LocationError ? e.message : (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const handleFinish = async (outcome: "completed" | "revisit", note: string) => {
    setError(null);
    setBusy("finish");
    try {
      const loc = await getCurrentLocation();
      await finishWork(id, loc, outcome, note);
      setFinishOpen(false);
      await load();
    } catch (e) {
      setFinishOpen(false);
      setError(e instanceof LocationError ? e.message : (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (ticket === undefined) {
    return (
      <>
        <PageHeader title="Ticket" backHref="/field" />
        <div className="mx-auto max-w-3xl space-y-3 px-4 pt-4 lg:px-6">
          <div className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="h-32 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }

  if (ticket === null) {
    return (
      <>
        <PageHeader title="Ticket not found" backHref="/field" />
        <p className="mx-auto max-w-3xl px-6 pt-8 text-muted">
          This ticket isn&rsquo;t assigned to you, or it no longer exists.
        </p>
      </>
    );
  }

  const { customer } = ticket;
  const pendingItems = needsItems(ticket);
  const showDock =
    ticket.status === "assigned" || ticket.status === "in_progress" || pendingItems;

  return (
    <>
      <PageHeader title={ticket.ticketNo} subtitle={typeLabel[ticket.type]} backHref="/field" />

      <div className={`mx-auto max-w-3xl px-4 pt-4 lg:px-6 ${showDock ? "pb-dock" : "pb-10"}`}>
        {/* Customer */}
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <TicketTypeIcon type={ticket.type} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-xl font-semibold leading-tight">{customer.name}</p>
              <p className="mt-1 font-mono text-[17px] tabular-nums tracking-wide">
                {formatLandline(customer.customerId)}
              </p>
            </div>
            <StatusBadge status={ticket.status} />
          </div>

          <p className="mt-4 flex items-start gap-2 text-[15px]">
            <MapPin className="mt-0.5 size-[18px] shrink-0 text-muted" />
            <span>
              {customer.address}
              {ticket.area && <span className="text-muted">, {ticket.area.name}</span>}
            </span>
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <a
              href={`tel:${customer.phone}`}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary-soft font-semibold text-primary active:brightness-95"
            >
              <Phone className="size-5" /> Call
            </a>
            {customer.location ? (
              <a
                href={directionsLink(customer.location.lat, customer.location.lng)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary-soft font-semibold text-primary active:brightness-95"
              >
                <Navigation className="size-5" /> Go to location
              </a>
            ) : (
              <span
                aria-disabled="true"
                className="flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-dashed border-line font-semibold text-muted/70"
              >
                <Navigation className="size-5" /> No location
              </span>
            )}
          </div>
          {!customer.location && (
            <p className="mt-2 text-sm text-muted">
              No map location saved for this customer. Call them for directions, or ask the office to add it.
            </p>
          )}
        </Card>

        {/* Job */}
        <SectionTitle>Job details</SectionTitle>
        <Card className="divide-y divide-line">
          {(ticket.status === "assigned" || ticket.status === "in_progress") && (
            <div className="flex items-baseline justify-between gap-4 px-4 py-3">
              <span className="text-[15px] text-muted">Visit date</span>
              <VisitDateLine ticket={ticket} className="justify-end text-right text-[15px]" />
            </div>
          )}
          {ticket.issueType && <Row label="Issue" value={ticket.issueType.name} />}
          <div className="px-4 py-3">
            <p className="text-sm text-muted">Description</p>
            <p className="mt-1 text-[15px] leading-relaxed">{ticket.description}</p>
          </div>
          <Row label="Created" value={formatDateTime(ticket.createdAt)} />
          {ticket.closedAt && <Row label="Completed" value={formatDateTime(ticket.closedAt)} />}
        </Card>

        {/* Items */}
        {ticket.status === "completed" && ticket.type !== "enquiry" && (
          <>
            <SectionTitle>Items used</SectionTitle>
            {pendingItems ? (
              <div className="rounded-2xl border border-amber/40 bg-amber-soft p-4 text-amber-ink">
                <p className="font-semibold">Items not added yet</p>
                <p className="mt-1 text-[15px]">
                  Add the items you used on this job before the end of the day.
                </p>
              </div>
            ) : ticket.items.length === 0 ? (
              <Card className="p-4 text-[15px] text-muted">No items were used on this job.</Card>
            ) : (
              <Card className="divide-y divide-line">
                {ticket.items.map((ti) => (
                  <Row
                    key={ti.id}
                    label={ti.item.name}
                    value={`${ti.quantity} ${unitLabel[ti.item.unit]}`}
                    strong
                  />
                ))}
              </Card>
            )}
          </>
        )}

        {/* Visits */}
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

      {showDock && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-safe backdrop-blur lg:left-64">
          <div className="mx-auto max-w-3xl px-4 py-3 lg:px-6">
            {error && (
              <div className="mb-3">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
            {ticket.status === "assigned" && (
              <Button className="w-full text-[17px]" onClick={handleStart} loading={busy === "start"}>
                {busy === "start" ? (
                  "Getting your location…"
                ) : (
                  <>
                    <MapPin className="size-5" /> Mark onsite
                  </>
                )}
              </Button>
            )}
            {ticket.status === "in_progress" && ticket.activeLog && (
              <div className="flex items-center gap-3">
                <LiveTimer since={ticket.activeLog.startTime} />
                <Button
                  variant="success"
                  className="flex-1 text-[17px]"
                  onClick={() => setFinishOpen(true)}
                >
                  <Square className="size-4 fill-current" /> Finish work
                </Button>
              </div>
            )}
            {pendingItems && (
              <Link
                href={`/field/tickets/${ticket.id}/items`}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[17px] font-semibold text-primary-ink active:brightness-95"
              >
                <PackageCheck className="size-5" /> Add items used
              </Link>
            )}
          </div>
        </div>
      )}

      <FinishSheet
        open={finishOpen}
        onClose={() => busy !== "finish" && setFinishOpen(false)}
        busy={busy === "finish"}
        onConfirm={handleFinish}
      />
    </>
  );
}

function LiveTimer({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
        <span className="size-2 rounded-full bg-primary [animation:live-pulse_1.6s_ease-in-out_infinite]" />
        On site
      </p>
      <p className="font-mono text-2xl font-semibold tabular-nums leading-tight">{formatElapsed(since, now)}</p>
    </div>
  );
}

function FinishSheet({
  open,
  onClose,
  busy,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  busy: boolean;
  onConfirm: (outcome: "completed" | "revisit", note: string) => void;
}) {
  const [outcome, setOutcome] = useState<"completed" | "revisit">("completed");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setOutcome("completed");
      setNote("");
    }
  }, [open]);

  const options = [
    {
      value: "completed" as const,
      title: "Job completed",
      body: "The ticket is closed. You can add the items used later today.",
      icon: <CheckCircle2 className="size-6 text-green" />,
    },
    {
      value: "revisit" as const,
      title: "Needs another visit",
      body: "The ticket stays on your list for the next visit.",
      icon: <RotateCcw className="size-6 text-amber" />,
    },
  ];

  return (
    <BottomSheet open={open} onClose={onClose} title="Finish work">
      <fieldset className="space-y-2">
        <legend className="sr-only">How did the visit go?</legend>
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-colors ${
              outcome === o.value ? "border-primary bg-primary-soft/50" : "border-line"
            }`}
          >
            <input
              type="radio"
              name="outcome"
              value={o.value}
              checked={outcome === o.value}
              onChange={() => setOutcome(o.value)}
              className="sr-only"
            />
            {o.icon}
            <span>
              <span className="block font-semibold">{o.title}</span>
              <span className="block text-[15px] text-muted">{o.body}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="mt-4 block">
        <span className="text-[15px] font-medium">
          Note {outcome === "revisit" ? "(what's left to do)" : "(optional)"}
        </span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          className="mt-1.5 w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 outline-none focus:border-primary"
          placeholder={outcome === "revisit" ? "e.g. Waiting for a new ONT" : "Anything the office should know"}
        />
      </label>

      <Button
        variant={outcome === "completed" ? "success" : "primary"}
        className="mt-4 w-full text-[17px]"
        loading={busy}
        disabled={outcome === "revisit" && note.trim() === ""}
        onClick={() => onConfirm(outcome, note)}
      >
        {busy ? "Getting your location…" : "Finish work"}
      </Button>
      <p className="mt-2 text-center text-sm text-muted">Your location is recorded when you finish.</p>
    </BottomSheet>
  );
}
