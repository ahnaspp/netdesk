"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, ExternalLink, Loader2, Phone, RefreshCw } from "lucide-react";
import { BSNL_PORTAL_URL, EXTENSION_DOWNLOAD, readBsnlOrders, toBsnlOrder, type BsnlImportResult } from "@/lib/bsnl";
import { importBsnlOrders } from "@/lib/data/office";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { BsnlInfo, TicketStatus } from "@/lib/types";
import { BottomSheet } from "@/components/BottomSheet";
import { Row } from "@/components/TicketParts";
import { Button, Card } from "@/components/ui";

// Jobs that came from the BSNL ZSmart portal: the orange BSNL tag, the order
// panel on job screens, and the Refresh from BSNL button on the Jobs page.

const orange = "border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300";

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

/** The customer as NetDesk has it, to hide BSNL details that say the same. */
type PanelCustomer = { name: string | null; phone: string; address: string | null } | null;

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").replace(/[\s,.]+/g, " ").trim().toLowerCase() === (b ?? "").replace(/[\s,.]+/g, " ").trim().toLowerCase();
const sameNumber = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").replace(/\D/g, "").slice(-10) === (b ?? "").replace(/\D/g, "").slice(-10);

/**
 * The BSNL order on a job screen. The job number is the BSNL Request No. and
 * the description is BSNL's Summary, so they aren't repeated here. BSNL's
 * name, contact and address show only when they differ from the customer card.
 */
export function BsnlPanel({ bsnl, jobStatus, customer }: { bsnl: BsnlInfo; jobStatus: TicketStatus; customer: PanelCustomer }) {
  const closed = bsnl.status === "CLOSED";
  const overdue = !closed && !!bsnl.deadline && new Date(bsnl.deadline) < new Date();
  const doneHere = jobStatus === "completed" || jobStatus === "cancelled";
  const showName = !!bsnl.name && !same(bsnl.name, customer?.name);
  const showContact = !!bsnl.contact && !sameNumber(bsnl.contact, customer?.phone);
  const showAddress = !!bsnl.address && !same(bsnl.address, customer?.address);
  return (
    <>
      {doneHere && !closed && (
        <p className="mb-2 flex items-start gap-2 rounded-xl bg-amber-soft px-4 py-3 text-[15px] font-medium text-amber-ink">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" /> Also close this order in the BSNL portal.
        </p>
      )}
      <Card className="divide-y divide-line">
        {bsnl.faultType && <Row label="Fault type" value={bsnl.faultType} />}
        {bsnl.task && <Row label="Task" value={bsnl.task} />}
        {bsnl.cfs && <Row label="CFS Specification" value={bsnl.cfs} />}
        {bsnl.taskOrderNo && <Row label="Task Order No." value={bsnl.taskOrderNo} />}
        {bsnl.workorderNo && <Row label="Workorder No." value={bsnl.workorderNo} />}
        {bsnl.priority && <Row label="Priority" value={bsnl.priority} />}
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
        {showName && <Row label="Name in BSNL" value={bsnl.name!} />}
        {showContact && (
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-[15px] text-muted">Contact in BSNL</span>
            <a href={`tel:${bsnl.contact}`} className="flex items-center gap-1.5 text-[15px] font-semibold tabular-nums text-primary">
              <Phone className="size-4" /> {bsnl.contact}
            </a>
          </div>
        )}
        {showAddress && (
          <div className="px-4 py-3">
            <p className="text-sm text-muted">Address in BSNL</p>
            <p className="mt-1 text-[15px] leading-relaxed">{bsnl.address}</p>
          </div>
        )}
      </Card>
      <p className="mt-2 px-1 text-xs text-muted">
        {closed
          ? `Closed in BSNL${bsnl.closedAt ? ` ${formatDateTime(bsnl.closedAt)}` : ""}`
          : bsnl.syncedAt
            ? `Checked in BSNL ${timeAgo(bsnl.syncedAt)}`
            : null}
      </p>
    </>
  );
}

type Step =
  | { kind: "reading" }
  | { kind: "saving"; count: number }
  | { kind: "done"; result: BsnlImportResult; complete: boolean; total: number }
  | { kind: "error"; title: string; body: string; portal?: boolean; download?: boolean };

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
          download: true,
        });
      } else if (reply.code === "OLD_EXTENSION") {
        setStep({
          kind: "error",
          title: "Update the BSNL extension",
          body: "This computer has an older version. Download the new one, install it in place of the old one, then try again.",
          download: true,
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
      const kinds = reply.kinds ?? (reply.complete ? ["provision"] : []);
      const result = await importBsnlOrders(orders, kinds.length > 0, kinds);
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
              {step.download && <DownloadExtension />}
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
              {!step.download && <Button onClick={run}>Try again</Button>}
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

/** Downloads the NetDesk BSNL extension (a zip served by NetDesk). */
export function DownloadExtension({ className = "" }: { className?: string }) {
  return (
    <a
      href={EXTENSION_DOWNLOAD}
      download
      className={`inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-ink ${className}`}
    >
      <Download className="size-5" /> Download extension
    </a>
  );
}
