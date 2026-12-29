"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useJobsLive } from "@/lib/useJobsLive";
import {
  CheckCircle2,
  ChevronRight,
  Gauge,
  History,
  MapPin,
  MapPinned,
  Navigation,
  Phone,
  RotateCcw,
  Square,
} from "lucide-react";
import {
  finishWork,
  getActiveItems,
  getMyAttendance,
  getPastJobs,
  getTicket,
  startWork,
  updateCustomerLocation,
  updateOpticalPower,
} from "@/lib/data/field";
import { directionsLink, getCurrentLocation, LocationError } from "@/lib/geo";
import { addressLine, contactNumber, customerName, formatDateTime, formatElapsed, formatOpticalPower, landlineText, typeLabel, unitLabel } from "@/lib/format";
import type { Item, TicketDetail } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Row, VisitCard } from "@/components/TicketParts";
import { VisitDateLine } from "@/components/VisitDateLine";
import { StatusBadge, TypeTag } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { FullSheet } from "@/components/FullSheet";
import { ItemsEditor, readQuantities, type ItemQuantities } from "@/components/ItemsEditor";
import { MapPicker } from "@/components/LocationField";
import { Button, Card, ErrorNote, SectionTitle } from "@/components/ui";
import { BsnlPanel } from "@/components/Bsnl";

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<TicketDetail | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState<"start" | "finish" | "location" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState<"finish" | "power" | "map" | null>(null);
  const [online, setOnline] = useState(true);
  const [pastCount, setPastCount] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [t, a, past] = await Promise.all([getTicket(id), getMyAttendance(), getPastJobs(id)]);
    setTicket(t);
    setOnline(a.state === "online");
    setPastCount(past.length);
  }, [id]);
  useEffect(() => {
    load();
    getActiveItems().then(setItems);
  }, [load]);
  // Someone else changed this job (assigned, rescheduled, cancelled): show it.
  useJobsLive(useCallback((ids: string[] | null) => {
    if (!ids || ids.includes(id)) load();
  }, [id, load]));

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

  // No location saved yet: one tap saves the phone's GPS position.
  const saveLocationHere = async () => {
    setError(null);
    setNotice(null);
    setBusy("location");
    try {
      const p = await getCurrentLocation();
      await updateCustomerLocation(id, p);
      setNotice("Location saved.");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (ticket === undefined) {
    return (
      <>
        <PageHeader title="Job" backHref="/field" />
        <div className="mx-auto max-w-3xl space-y-3 px-4 pt-4 lg:px-6">
          <div className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="h-32 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }

  if (ticket === null || !ticket.customer) {
    return (
      <>
        <PageHeader title="Job not found" backHref="/field" />
        <p className="mx-auto max-w-3xl px-6 pt-8 text-muted">
          This job isn&rsquo;t assigned to you, or it no longer exists.
        </p>
      </>
    );
  }

  const customer = ticket.customer;
  const isOpen = ticket.status === "assigned" || ticket.status === "revisit" || ticket.status === "in_progress";
  const canStart = ticket.status === "assigned" || ticket.status === "revisit";

  return (
    <>
      <PageHeader title={ticket.ticketNo} subtitle={typeLabel[ticket.type]} backHref="/field" />

      <div className={`mx-auto max-w-3xl px-4 pt-4 lg:px-6 ${isOpen ? "pb-dock" : "pb-10"}`}>
        {notice && (
          <p
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green"
          >
            <CheckCircle2 className="size-5 shrink-0" /> {notice}
          </p>
        )}

        {/* Customer */}
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <TicketTypeIcon type={ticket.type} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-xl font-semibold leading-tight">{customerName(customer.name)}</p>
              <p className="mt-1 font-mono text-[17px] tabular-nums tracking-wide">{landlineText(customer)}</p>
            </div>
            <StatusBadge status={ticket.status} />
          </div>

          <p className="mt-4 flex items-start gap-2 text-[15px]">
            <MapPin className="mt-0.5 size-[18px] shrink-0 text-muted" />
            <span>
              {addressLine(customer.address)}
              {ticket.area && <span className="text-muted">, {ticket.area.name}</span>}
            </span>
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {contactNumber(customer) ? (
              <a
                href={`tel:${contactNumber(customer)}`}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary-soft font-semibold text-primary active:brightness-95"
              >
                <Phone className="size-5" /> Call
              </a>
            ) : (
              <span
                aria-disabled="true"
                className="flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-dashed border-line font-semibold text-muted/70"
              >
                <Phone className="size-5" /> No number
              </span>
            )}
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

          {/* Field updates (location, optical power) while the job is open, and the customer's history */}
          <div className="-mx-4 -mb-4 mt-4 divide-y divide-line border-t border-line">
            {isOpen && (
              <>
                <div className="flex items-center gap-3 px-4 py-2.5">
                  <MapPinned className={`size-5 shrink-0 ${customer.location ? "text-green" : "text-muted"}`} />
                  <span className="flex-1 text-[15px]">{customer.location ? "Location saved" : "No location"}</span>
                  {customer.location ? (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setOpen("map");
                      }}
                      className="min-h-10 rounded-lg px-3 font-semibold text-primary active:bg-primary-soft"
                    >
                      Update location
                    </button>
                  ) : (
                    <Button
                      variant="ghost"
                      className="min-h-10 px-3"
                      loading={busy === "location"}
                      onClick={saveLocationHere}
                    >
                      Save location
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5">
                  <Gauge className="size-5 shrink-0 text-muted" />
                  <span className="flex-1 text-[15px]">
                    Optical power{" "}
                    {ticket.opticalPower !== null ? (
                      <span className="font-semibold tabular-nums">{formatOpticalPower(ticket.opticalPower)}</span>
                    ) : (
                      <span className="text-muted">not added</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      setOpen("power");
                    }}
                    className="min-h-10 rounded-lg px-3 font-semibold text-primary active:bg-primary-soft"
                  >
                    {ticket.opticalPower !== null ? "Update" : "Add"}
                  </button>
                </div>
              </>
            )}
            <div className="flex items-center gap-3 px-4 py-2.5">
              <History className="size-5 shrink-0 text-muted" />
              <span className="flex-1 text-[15px]">
                Previous jobs <span className="text-muted">{pastCount === null ? "" : pastCount || "None"}</span>
              </span>
              {pastCount ? (
                <Link
                  href={`/field/tickets/${ticket.id}/history`}
                  className="flex min-h-10 items-center gap-0.5 rounded-lg px-3 font-semibold text-primary active:bg-primary-soft"
                >
                  View <ChevronRight className="size-4" />
                </Link>
              ) : null}
            </div>
          </div>
        </Card>

        {/* Job */}
        <SectionTitle>Job details</SectionTitle>
        <Card className="divide-y divide-line">
          {isOpen && (
            <div className="flex items-baseline justify-between gap-4 px-4 py-3">
              <span className="text-[15px] text-muted">Visit date</span>
              <VisitDateLine ticket={ticket} className="justify-end text-right text-[15px]" />
            </div>
          )}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-[15px] text-muted">Type</span>
            <TypeTag type={ticket.type} />
          </div>
          {ticket.issueType && <Row label="Complaint type" value={ticket.issueType.name} />}
          {ticket.plan && <Row label="Plan" value={ticket.plan.name} />}
          {ticket.description && (
            <div className="px-4 py-3">
              <p className="text-sm text-muted">Description</p>
              <p className="mt-1 text-[15px] leading-relaxed">{ticket.description}</p>
            </div>
          )}
          {!isOpen && ticket.opticalPower !== null && (
            <Row label="Optical power" value={formatOpticalPower(ticket.opticalPower)} strong />
          )}
          <Row label="Created" value={formatDateTime(ticket.createdAt)} />
          {ticket.closedAt && <Row label="Completed" value={formatDateTime(ticket.closedAt)} />}
        </Card>

        {ticket.bsnl && (
          <>
            <SectionTitle>BSNL order</SectionTitle>
            <BsnlPanel bsnl={ticket.bsnl} jobStatus={ticket.status} customer={customer} />
          </>
        )}

        {/* Items used on all visits so far */}
        {(ticket.items.length > 0 || ticket.status === "completed") && (
          <>
            <SectionTitle>Items used</SectionTitle>
            {ticket.items.length === 0 ? (
              <Card className="p-4 text-[15px] text-muted">No items used</Card>
            ) : (
              <Card className="divide-y divide-line">
                {ticket.items.map((ti) => (
                  <Row key={ti.id} label={ti.item.name} value={`${ti.quantity} ${unitLabel[ti.item.unit]}`} strong />
                ))}
              </Card>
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

      {isOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-safe backdrop-blur lg:left-64">
          <div className="mx-auto max-w-3xl px-4 py-3 lg:px-6">
            {error && !open && (
              <div className="mb-3">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
            {canStart && !online && (
              <Link
                href="/field"
                className="flex min-h-12 w-full items-center justify-center rounded-xl border border-line font-semibold text-primary active:bg-surface-2"
              >
                Start your day to begin work
              </Link>
            )}
            {canStart && online && (
              <Button className="w-full text-[17px]" onClick={handleStart} loading={busy === "start"}>
                {busy === "start" ? (
                  "Getting your location…"
                ) : (
                  <>
                    <MapPin className="size-5" /> Mark onsite
                    {ticket.status === "revisit" && (
                      <span className="font-normal opacity-80">(visit {ticket.workLogs.length + 1})</span>
                    )}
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
                  onClick={() => {
                    setError(null);
                    setOpen("finish");
                  }}
                >
                  <Square className="size-4 fill-current" /> Finish work
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <FinishWork
        open={open === "finish"}
        items={items}
        onClose={() => busy !== "finish" && setOpen(null)}
        busy={busy === "finish"}
        onConfirm={async (outcome, note, rows) => {
          setBusy("finish");
          try {
            const loc = await getCurrentLocation();
            await finishWork(id, loc, outcome, note, rows);
            setOpen(null);
            await load();
          } finally {
            setBusy(null);
          }
        }}
      />

      <OpticalPowerSheet
        open={open === "power"}
        current={ticket.opticalPower}
        onClose={() => setOpen(null)}
        onSave={async (v) => {
          const saved = await updateOpticalPower(id, v);
          setOpen(null);
          setNotice(`Optical power saved: ${formatOpticalPower(saved)}.`);
          await load();
        }}
      />

      {open === "map" && (
        <MapPicker
          initial={customer.location}
          onCancel={() => setOpen(null)}
          onSave={async (p) => {
            await updateCustomerLocation(id, p);
            setOpen(null);
            setNotice("Location updated.");
            await load();
          }}
        />
      )}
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

function FinishWork({
  open,
  items,
  onClose,
  busy,
  onConfirm,
}: {
  open: boolean;
  items: Item[];
  onClose: () => void;
  busy: boolean;
  onConfirm: (
    outcome: "completed" | "revisit",
    note: string,
    rows: { itemId: string; quantity: number }[],
  ) => Promise<void>;
}) {
  const [outcome, setOutcome] = useState<"completed" | "revisit">("completed");
  const [qty, setQty] = useState<ItemQuantities>({});
  const [noneUsed, setNoneUsed] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setOutcome("completed");
      setQty({});
      setNoneUsed(false);
      setNote("");
      setError(null);
    }
  }, [open]);

  const { rows, anyUsed, error: qtyError } = readQuantities(items, qty);

  const submit = async () => {
    setError(null);
    if (qtyError) return setError(qtyError);
    if (outcome === "completed" && !anyUsed && !noneUsed)
      return setError("Add the items used, or tick “No items used”.");
    if (outcome === "revisit" && !note.trim()) return setError("Add what's left to do.");
    try {
      await onConfirm(outcome, note, rows);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const options = [
    { value: "completed" as const, title: "Job completed", icon: <CheckCircle2 className="size-6 text-green" /> },
    { value: "revisit" as const, title: "Needs another visit", icon: <RotateCcw className="size-6 text-amber" /> },
  ];

  return (
    <FullSheet
      open={open}
      onClose={onClose}
      title="Finish work"
      footer={
        <>
          {error && (
            <div className="mb-3">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <Button
            variant={outcome === "completed" ? "success" : "primary"}
            className="w-full text-[17px]"
            loading={busy}
            onClick={submit}
          >
            {busy ? "Getting your location…" : "Finish work"}
          </Button>
        </>
      }
    >
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">How did the visit go?</legend>
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-center font-semibold transition-colors ${
              outcome === o.value ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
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
            {o.title}
          </label>
        ))}
      </fieldset>

      <h3 className="mb-2 mt-5 px-1 text-[15px] font-semibold text-muted">
        Items used {outcome === "revisit" && <span className="font-normal">(optional)</span>}
      </h3>
      <ItemsEditor
        items={items}
        value={qty}
        onChange={(v) => {
          setQty(v);
          if (Object.values(v).some((x) => Number(x) > 0)) setNoneUsed(false);
        }}
      />
      {outcome === "completed" && (
        <label className="mt-2 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <input
            type="checkbox"
            checked={noneUsed}
            disabled={anyUsed}
            onChange={(e) => setNoneUsed(e.target.checked)}
            className="size-5 accent-[var(--primary)]"
          />
          <span className={`text-[15px] ${anyUsed ? "text-muted" : ""}`}>No items used</span>
        </label>
      )}

      <label className="mt-5 block">
        <span className="px-1 text-[15px] font-semibold text-muted">
          Note <span className="font-normal">{outcome === "revisit" ? "(what's left to do)" : "(optional)"}</span>
        </span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 outline-none focus:border-primary"
          placeholder={outcome === "revisit" ? "e.g. Waiting for a new ONT" : ""}
        />
      </label>
    </FullSheet>
  );
}

function OpticalPowerSheet({
  open,
  current,
  onClose,
  onSave,
}: {
  open: boolean;
  current: number | null;
  onClose: () => void;
  onSave: (v: number) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValue(current !== null ? String(Math.abs(current)) : "");
      setError(null);
    }
  }, [open, current]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave(Number(value));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={() => !saving && onClose()} title="Optical power">
      <form onSubmit={save} noValidate>
        <label htmlFor="optical-power" className="sr-only">
          Optical power in dBm
        </label>
        <div className="flex h-14 items-center gap-2 rounded-xl border-2 border-line bg-surface px-4 focus-within:border-primary">
          <span className="text-2xl font-semibold text-muted" aria-hidden>
            −
          </span>
          <input
            id="optical-power"
            inputMode="decimal"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="18.5"
            className="min-w-0 flex-1 bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-muted/40"
          />
          <span className="text-lg text-muted">dBm</span>
        </div>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <Button type="submit" className="mt-4 w-full" loading={saving} disabled={!value}>
          Save
        </Button>
      </form>
    </BottomSheet>
  );
}
