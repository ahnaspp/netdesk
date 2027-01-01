"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, ClipboardList, Gauge, Mail, Phone, Plus, Router, Trash2 } from "lucide-react";
import { deleteCustomer, getAreas, getCustomer, getPlans, updateCustomer, type CustomerRow, type OfficeTicket } from "@/lib/data/office";
import { customerName, formatDateTime, formatOpticalPower, landlineText, planCostLine, planLabel, typeLabel } from "@/lib/format";
import type { Area, Plan } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { CustomerForm } from "@/components/CustomerForm";
import { LocationBadge } from "@/components/CustomerListView";
import { EnquiryStatusBadge, StatusBadge } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button, Card, EmptyState, ErrorNote } from "@/components/ui";

type Detail = CustomerRow & { tickets: OfficeTicket[] };

/**
 * One customer: edit their details, plan and map location, and see their jobs.
 * `newTicketHref` is set for office staff, who create jobs and enquiries.
 */
export function CustomerDetailView({
  basePath,
  ticketBasePath,
  newTicketHref,
}: {
  basePath: string;
  ticketBasePath: string;
  newTicketHref?: string;
}) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [customer, setCustomer] = useState<Detail | null | undefined>(undefined);
  const [areas, setAreas] = useState<Area[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [tab, setTab] = useState<"details" | "tickets">("details");
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => setCustomer(await getCustomer(id)), [id]);
  useEffect(() => {
    load();
    getAreas().then(setAreas);
    getPlans().then(setPlans);
  }, [load]);

  // Arriving from Add customer.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("added") === "1") setNotice("Customer added.");
  }, []);

  if (customer === undefined) {
    return (
      <>
        <PageHeader title="Customer" backHref={basePath} />
        <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
          <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }
  if (customer === null) {
    return (
      <>
        <PageHeader title="Customer not found" backHref={basePath} />
        <p className="mx-auto max-w-3xl px-6 pt-8 text-muted">This customer doesn&rsquo;t exist or was deleted.</p>
      </>
    );
  }

  const remove = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCustomer(customer.id);
      router.replace(basePath);
    } catch (e) {
      setDeleteError((e as Error).message);
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader title={customerName(customer.name)} subtitle={landlineText(customer)} backHref={basePath} />

      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        {notice && (
          <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green">
            <CheckCircle2 className="size-5 shrink-0" /> {notice}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1">
          {customer.phone && (
            <a href={`tel:${customer.phone}`} className="flex min-h-10 items-center gap-1.5 font-semibold text-primary">
              <Phone className="size-[18px]" /> {customer.phone}
            </a>
          )}
          {customer.email && (
            <a href={`mailto:${customer.email}`} className="flex min-h-10 items-center gap-1.5 text-[15px] text-primary">
              <Mail className="size-[18px]" /> {customer.email}
            </a>
          )}
          {(customer.planName || planCostLine(customer.planCost, customer.planPeriod)) && (
            <span className="flex items-center gap-1.5 text-sm text-muted">
              <Router className="size-4" />
              <span className="text-ink">
                {[customer.planName, planCostLine(customer.planCost, customer.planPeriod)].filter(Boolean).join(" · ")}
              </span>
            </span>
          )}
          <LocationBadge saved={Boolean(customer.location)} />
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Gauge className="size-4" />
            {customer.opticalPower !== null ? (
              <>
                <span className="font-semibold tabular-nums text-ink">{formatOpticalPower(customer.opticalPower)}</span>
                {customer.opticalPowerAt && <span>{formatDateTime(customer.opticalPowerAt)}</span>}
              </>
            ) : (
              "No optical power"
            )}
          </span>
          {newTicketHref && (
            <Link
              href={`${newTicketHref}?customer=${customer.id}`}
              className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-ink"
            >
              <Plus className="size-5" /> New
            </Link>
          )}
        </div>

        <div className="mb-4 mt-3 grid grid-cols-2 border-b border-line" role="tablist">
          {(
            [
              ["details", "Details"],
              ["tickets", `Jobs (${customer.totalTickets})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                setNotice(null);
              }}
              className={`-mb-px min-h-12 border-b-2 text-[15px] font-semibold ${
                tab === key ? "border-primary text-primary" : "border-transparent text-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "details" ? (
          <>
            <Card className="p-4">
              <CustomerForm
                key={`${customer.landlineId}-${customer.name}-${customer.phone}-${customer.areaId}-${customer.address}-${customer.planId}-${customer.planPeriod}-${customer.planCost}-${customer.email}-${customer.opticalPower}-${customer.location?.lat}-${customer.location?.lng}-${plans.length}`}
                areas={areas}
                plans={
                  // Keep the customer's plan listed even if it's been taken out of use.
                  customer.planId && !plans.some((p) => p.id === customer.planId) && customer.planName
                    ? [...plans, { id: customer.planId, name: customer.planName, cost: customer.planCost, isActive: false }]
                    : plans
                }
                isNew={false}
                initial={customer}
                submitLabel="Save changes"
                onSubmit={async (input) => {
                  await updateCustomer(customer.id, input);
                  setNotice("Changes saved.");
                  await load();
                  window.scrollTo(0, 0);
                }}
              />
            </Card>

            <Card className="mt-6">
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
                className="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-surface-2"
              >
                <Trash2 className="size-5 text-red" />
                <span className="flex-1 font-semibold text-red">Delete customer</span>
              </button>
            </Card>
          </>
        ) : customer.tickets.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="size-8" />}
            title="No jobs yet"
            body={
              undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {customer.tickets.map((t) => (
              <Link
                key={t.id}
                href={`${ticketBasePath}/${t.id}`}
                className="flex min-w-0 gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-surface-2 lg:hover:bg-surface-2"
              >
                <TicketTypeIcon type={t.type} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-muted">{t.ticketNo}</p>
                      <p className="mt-0.5 font-semibold">{t.issueType?.name ?? (t.plan ? planLabel(t.plan) : typeLabel[t.type])}</p>
                    </div>
                    <ChevronRight className="mt-2 size-5 shrink-0 text-muted/60" />
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{t.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {t.type === "enquiry" ? <EnquiryStatusBadge ticket={t} /> : <StatusBadge status={t.status} view="office" />}
                    <span className="text-xs text-muted">
                      {t.closedAt ? `Closed ${formatDateTime(t.closedAt)}` : `Created ${formatDateTime(t.createdAt)}`}
                      {t.assignee && `, ${t.assignee.fullName}`}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <BottomSheet open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)} title={`Delete ${customerName(customer.name)}?`}>
        <p className="text-[15px] text-muted">
          {customer.totalTickets > 0
            ? "Customers with jobs can't be deleted."
            : "The customer will be removed. This can't be undone."}
        </p>
        {deleteError && (
          <div className="mt-3">
            <ErrorNote>{deleteError}</ErrorNote>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Keep customer
          </Button>
          <Button variant="danger" loading={deleting} disabled={customer.totalTickets > 0} onClick={remove}>
            Delete
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
