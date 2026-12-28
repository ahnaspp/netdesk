"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Phone, RefreshCw } from "lucide-react";
import { BSNL_PORTAL_URL, readBsnlOrders, toBsnlOrder, type BsnlImportResult } from "@/lib/bsnl";
import { importBsnlOrders } from "@/lib/data/office";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { BsnlInfo, TicketStatus } from "@/lib/types";
import { BottomSheet } from "@/components/BottomSheet";
import { Row } from "@/components/TicketParts";
import { Button, Card } from "@/components/ui";

// Jobs that came from the BSNL ZSmart portal: the orange BSNL tag, the order
// panel on job screens, and the Refresh from BSNL button on the Jobs page.

const orange = "border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300";

const statusLabel = (s: string | null) =>
  s === "NEW" ? "Prepare" : s === "PROCESSING" ? "In Progress" : s === "CLOSED" ? "Closed in BSNL" : (s ?? "–");

export function BsnlTag({ bsnl }: { bsnl: BsnlInfo }) {
  const closed = bsnl.status === "CLOSED";
  return (
    <span
      title={`BSNL order ${bsnl.orderNo}`}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
        closed ? "border-line text-muted" : orange
      }`}
    >
      {closed && <CheckCircle2 className="size-3" />}
      {closed ? "Closed in BSNL" : "BSNL"}
    </span>
  );
}

/** The BSNL order on a job screen: order number, status, deadline and BSNL's customer details. */
export function BsnlPanel({ bsnl, jobStatus }: { bsnl: BsnlInfo; jobStatus: TicketStatus }) {
  const closed = bsnl.status === "CLOSED";
  const overdue = !closed && !!bsnl.deadline && new Date(bsnl.deadline) < new Date();
  const doneHere = jobStatus === "completed" || jobStatus === "cancelled";
  return (
    <>
      {doneHere && !closed && (
        <p className="mb-2 flex items-start gap-2 rounded-xl bg-amber-soft px-4 py-3 text-[15px] font-medium text-amber-ink">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" /> Also close this order in the BSNL portal.
        </p>
      )}
      <Card className="divide-y divide-line">
        {bsnl.task && <Row label="Task" value={bsnl.task} />}
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <span className="text-[15px] text-muted">BSNL status</span>
          <span className="text-right text-[15px]">
            {statusLabel(bsnl.status)}
            {closed && bsnl.closedAt && <span className="text-muted">, {formatDateTime(bsnl.closedAt)}</span>}
          </span>
        </div>
        {bsnl.orderedAt && <Row label="Ordered" value={formatDateTime(bsnl.orderedAt)} />}
        {bsnl.deadline && (
          <div className="flex items-baseline justify-between gap-4 px-4 py-3">
            <span className="text-[15px] text-muted">Deadline</span>
            <span className={`text-right text-[15px] ${overdue ? "font-semibold text-red" : ""}`}>
              {formatDateTime(bsnl.deadline)}
              {overdue && ", overdue"}
            </span>
          </div>
        )}
        {bsnl.name && <Row label="Name in BSNL" value={bsnl.name} />}
        {bsnl.contact && (
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-[15px] text-muted">Contact in BSNL</span>
            <a href={`tel:${bsnl.contact}`} className="flex items-center gap-1.5 text-[15px] font-semibold tabular-nums text-primary">
              <Phone className="size-4" /> {bsnl.contact}
            </a>
          </div>
        )}
        {bsnl.address && (
          <div className="px-4 py-3">
            <p className="text-sm text-muted">Address in BSNL</p>
            <p className="mt-1 text-[15px] leading-relaxed">{bsnl.address}</p>
          </div>
        )}
      </Card>
      {bsnl.syncedAt && <p className="mt-2 px-1 text-xs text-muted">Checked in BSNL {timeAgo(bsnl.syncedAt)}</p>}
    </>
  );
}

type Step =
  | { kind: "reading" }
  | { kind: "saving"; count: number }
  | { kind: "done"; result: BsnlImportResult; complete: boolean; total: number }
  | { kind: "error"; title: string; body: string; portal?: boolean };

/** Refresh from BSNL: reads pending orders through the extension and imports them. */
export function BsnlRefresh({ jobsPath, onDone }: { jobsPath: string; onDone: () => void }) {
  const [step, setStep] = useState<Step | null>(null);
  const busy = step?.kind === "reading" || step?.kind === "saving";

  const run = async () => {
    setStep({ kind: "reading" });
    const reply = await readBsnlOrders();
    if (!reply.ok) {
      if (reply.code === "NO_EXTENSION") {
        setStep({
          kind: "error",
          title: "BSNL extension not found",
          body: "Install the NetDesk BSNL extension in this browser and try again.",
        });
      } else if (reply.code === "NO_TAB") {
        setStep({ kind: "error", title: "Open the BSNL portal", body: "Open the BSNL portal in another tab and log in, then try again.", portal: true });
      } else if (reply.code === "NOT_LOGGED_IN") {
        setStep({ kind: "error", title: "Log in to the BSNL portal", body: "Your BSNL portal login has ended. Log in again in the BSNL tab, then try again.", portal: true });
      } else {
        setStep({ kind: "error", title: "Couldn't read BSNL orders", body: reply.message ?? "Try again in a minute." });
      }
      return;
    }
    const orders = reply.rows.filter((r) => r.REQUEST_NO).map(toBsnlOrder);
    setStep({ kind: "saving", count: orders.length });
    try {
      const result = await importBsnlOrders(orders, reply.complete);
      setStep({ kind: "done", result, complete: reply.complete, total: orders.length });
      if (result.created.length || result.closed) onDone();
    } catch (e) {
      setStep({ kind: "error", title: "Couldn't save BSNL orders", body: (e as Error).message });
    }
  };

  const close = () => {
    if (busy) return;
    if (step?.kind === "done") onDone();
    setStep(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={run}
        className={`hidden h-11 items-center gap-2 rounded-xl border px-4 font-semibold lg:inline-flex ${orange}`}
      >
        <RefreshCw className="size-[18px]" /> Refresh from BSNL
      </button>

      <BottomSheet open={step !== null} onClose={close} title="Refresh from BSNL">
        {step?.kind === "reading" || step?.kind === "saving" ? (
          <p className="flex items-center gap-3 py-6 text-[15px]">
            <Loader2 className="size-6 animate-spin text-primary" />
            {step.kind === "reading" ? "Reading pending orders from the BSNL portal…" : `Saving ${step.count} orders…`}
          </p>
        ) : step?.kind === "error" ? (
          <div>
            <p className="flex items-center gap-2 text-[17px] font-semibold">
              <AlertTriangle className="size-5 text-amber" /> {step.title}
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{step.body}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {step.portal && (
                <a
                  href={BSNL_PORTAL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line px-5 font-semibold"
                >
                  <ExternalLink className="size-5" /> Open BSNL portal
                </a>
              )}
              <Button onClick={run}>Try again</Button>
              <button type="button" onClick={close} className="min-h-12 px-4 font-semibold text-muted">
                Close
              </button>
            </div>
          </div>
        ) : step?.kind === "done" ? (
          <BsnlResult result={step.result} complete={step.complete} total={step.total} jobsPath={jobsPath} onClose={close} />
        ) : null}
      </BottomSheet>
    </>
  );
}

function BsnlResult({
  result,
  complete,
  total,
  jobsPath,
  onClose,
}: {
  result: BsnlImportResult;
  complete: boolean;
  total: number;
  jobsPath: string;
  onClose: () => void;
}) {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return (
    <div>
      <p className="flex items-center gap-2 text-[17px] font-semibold">
        <CheckCircle2 className="size-5 text-green" /> {n(total, "pending order", "pending orders")} in BSNL
      </p>
      <Card className="mt-4 divide-y divide-line">
        <Row label="New jobs" value={String(result.created.length)} strong />
        <Row label="Already in NetDesk" value={String(result.updated)} strong />
        <Row label="Closed in BSNL" value={String(result.closed)} strong />
        <Row label="New customers" value={String(result.customers)} strong />
      </Card>
      {result.created.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {result.created.slice(0, 8).map((c) => (
            <Link
              key={c.id}
              href={`${jobsPath}/${c.id}`}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${orange}`}
              title={c.order_no}
            >
              {c.job_no}
            </Link>
          ))}
          {result.created.length > 8 && (
            <span className="px-1 py-1 text-sm text-muted">and {result.created.length - 8} more (filter the jobs by BSNL)</span>
          )}
        </div>
      )}
      {result.skipped.length > 0 && (
        <div className="mt-4 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink">
          <p className="font-semibold">{n(result.skipped.length, "order wasn't imported", "orders weren't imported")}</p>
          <ul className="mt-1 space-y-0.5">
            {result.skipped.map((s) => (
              <li key={s.order_no}>
                <span className="font-mono">{s.order_no}</span>: {s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!complete && (
        <p className="mt-3 text-sm text-muted">Not every page could be read from BSNL, so no job was marked closed. Try again later.</p>
      )}
      <Button className="mt-5 w-full" onClick={onClose}>
        Done
      </Button>
    </div>
  );
}
