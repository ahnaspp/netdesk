"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, MapPin, Phone, Search, UserPlus } from "lucide-react";
import {
  createCustomer,
  createTicket,
  getAreas,
  getCustomer,
  getFieldStaff,
  getIssueTypes,
  getOfficeTicket,
  getOpenTicketsForCustomer,
  getPlans,
  searchCustomers,
  type CustomerInput,
  type CustomerRow,
  type FieldStaffOption,
  type OfficeTicket,
} from "@/lib/data/office";
import { addressLine, customerName, dateKeyFromToday, landlineText, nameCaps, planLabel, typeLabel } from "@/lib/format";
import type { Area, IssueType, Plan, TicketType } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StaffPicker } from "@/components/StaffPicker";
import { CustomerForm } from "@/components/CustomerForm";
import { DuplicateCustomer } from "@/components/DuplicateCustomer";
import { VisitDatePicker } from "@/components/VisitDatePicker";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { Button, Card, ErrorNote } from "@/components/ui";

const TYPES: TicketType[] = ["complaint", "installation", "enquiry"];

export default function NewTicketPage() {
  return (
    <Suspense>
      <NewTicket />
    </Suspense>
  );
}

function NewTicket() {
  const router = useRouter();
  const params = useSearchParams();
  // Opened from a customer's page or Jobs tab, or converting an enquiry.
  const presetCustomer = params.get("customer");
  const fromEnquiryId = params.get("from");
  const presetType = params.get("type") as TicketType | null;

  const [type, setType] = useState<TicketType>(
    fromEnquiryId ? "installation" : presetType && TYPES.includes(presetType) ? presetType : "complaint",
  );
  const [areas, setAreas] = useState<Area[]>([]);
  const [issueTypes, setIssueTypes] = useState<IssueType[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);

  const [customer, setCustomer] = useState<CustomerRow | null>(null);
  const [enquiryMode, setEnquiryMode] = useState<"new" | "existing">("new");
  const [prospectName, setProspectName] = useState("");
  const [prospectPhone, setProspectPhone] = useState("");
  const [prospectAreaId, setProspectAreaId] = useState("");
  const [prospectAddress, setProspectAddress] = useState("");
  const [initialProspect, setInitialProspect] = useState<Partial<CustomerInput> | undefined>(undefined);
  const [openTickets, setOpenTickets] = useState<OfficeTicket[]>([]);
  const [staff, setStaff] = useState<FieldStaffOption[]>([]);

  const [issueTypeId, setIssueTypeId] = useState<string | null>(null);
  const [planId, setPlanId] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [visitDate, setVisitDate] = useState(() => dateKeyFromToday(0));
  const [followUp, setFollowUp] = useState(true);
  const [followUpDate, setFollowUpDate] = useState(() => dateKeyFromToday(1));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAreas().then(setAreas);
    getIssueTypes().then(setIssueTypes);
    getPlans().then(setPlans);
  }, []);

  const selectCustomer = async (c: CustomerRow) => {
    setCustomer(c);
    setError(null);
    setStaff([]);
    setAssignedTo(null);
    setPlanId(c.planId ?? "");
    const [open, fieldStaff] = await Promise.all([getOpenTicketsForCustomer(c.id), getFieldStaff(c.areaId ?? undefined)]);
    setOpenTickets(open);
    setStaff(fieldStaff);
    // Suggest the least busy staff member in the customer's area.
    setAssignedTo(fieldStaff.find((s) => s.areaId === c.areaId)?.id ?? null);
  };

  useEffect(() => {
    if (!presetCustomer) return;
    getCustomer(presetCustomer).then((c) => c && selectCustomer(c));
    // selectCustomer only sets state; run once for the address's customer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetCustomer]);

  useEffect(() => {
    if (!fromEnquiryId || presetCustomer) return;
    getOfficeTicket(fromEnquiryId).then((t) => {
      if (!t) return;
      if (t.customerId) {
        getCustomer(t.customerId).then((c) => c && selectCustomer(c));
      } else {
        setInitialProspect({
          name: t.prospectName ?? "",
          phone: t.prospectPhone ?? "",
          address: t.prospectAddress ?? "",
          areaId: t.prospectAreaId ?? "",
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromEnquiryId, presetCustomer]);

  const isEnquiry = type === "enquiry";
  const isNewProspectEnquiry = isEnquiry && !customer && enquiryMode === "new";
  const showRest = Boolean(customer) || isNewProspectEnquiry;
  const sameTypeOpen = openTickets.filter((t) => t.type === type);

  const submit = async () => {
    if (!customer && !isNewProspectEnquiry) return;
    setError(null);
    setSaving(true);
    try {
      const t = await createTicket({
        customerId: customer?.id ?? null,
        prospect: customer
          ? null
          : {
              name: prospectName,
              phone: prospectPhone,
              address: prospectAddress,
              areaId: prospectAreaId || null,
            },
        type,
        issueTypeId,
        planId: planId || null,
        description,
        assignedTo: isEnquiry ? null : assignedTo,
        visitDate: isEnquiry ? null : visitDate,
        followUpDate: isEnquiry && followUp ? followUpDate : null,
        fromEnquiryId,
      });
      router.replace(`/office/tickets/${t.id}?created=1`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const submitLabel = isEnquiry
    ? followUp
      ? "Save enquiry"
      : "Save and close"
    : assignedTo
      ? `Create and assign to ${staff.find((s) => s.id === assignedTo)?.fullName.split(" ")[0] ?? ""}`
      : `Create ${typeLabel[type].toLowerCase()}`;

  let n = 1;

  return (
    <>
      <PageHeader
        title={`New ${typeLabel[type].toLowerCase()}`}
        subtitle={fromEnquiryId ? "From enquiry" : undefined}
      />

      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        {!fromEnquiryId && (
          <Step n={n++} title="Type">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type">
              {TYPES.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={type === k}
                  onClick={() => {
                    setType(k);
                    setError(null);
                  }}
                  className={`flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3 text-center text-sm font-semibold ${
                    type === k ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                  }`}
                >
                  <TicketTypeIcon type={k} />
                  {typeLabel[k]}
                </button>
              ))}
            </div>
          </Step>
        )}

        <Step n={n++} title={isEnquiry ? "Enquirer" : "Customer"}>
          {customer ? (
            <>
              <Card className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">{customerName(customer.name)}</p>
                    <p className="font-mono text-[17px] tabular-nums">{landlineText(customer)}</p>
                  </div>
                  {!fromEnquiryId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomer(null);
                        setOpenTickets([]);
                      }}
                      className="min-h-10 shrink-0 rounded-lg px-3 font-semibold text-primary active:bg-primary-soft"
                    >
                      Change
                    </button>
                  )}
                </div>
                <p className="mt-2 flex items-start gap-2 text-[15px] text-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  {addressLine(customer.address, customer.areaName)}
                </p>
                {customer.phone && (
                  <p className="mt-1 flex items-center gap-2 text-[15px] text-muted">
                    <Phone className="size-4 shrink-0" />
                    {customer.phone}
                  </p>
                )}
              </Card>

              {sameTypeOpen.length > 0 && (
                <div className="mt-3 rounded-2xl border border-amber/40 bg-amber-soft p-4 text-amber-ink">
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="size-5 shrink-0" />
                    Already has an open {typeLabel[type].toLowerCase()}
                  </p>
                  <ul className="mt-2 space-y-1 text-[15px]">
                    {sameTypeOpen.map((t) => (
                      <li key={t.id}>
                        <Link href={`/office/tickets/${t.id}`} className="font-semibold underline underline-offset-2">
                          {t.ticketNo}
                        </Link>
                        {", "}
                        {t.issueType?.name ?? (t.plan ? planLabel(t.plan) : t.description)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-sm">Same request? Open that one instead.</p>
                </div>
              )}
            </>
          ) : isEnquiry ? (
            <div>
              <div className="mb-3 grid grid-cols-2 gap-2">
                {(
                  [
                    ["new", "New person"],
                    ["existing", "Existing customer"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={enquiryMode === mode}
                    onClick={() => {
                      setEnquiryMode(mode);
                      setError(null);
                    }}
                    className={`min-h-11 rounded-xl border-2 px-3 text-[15px] font-semibold ${
                      enquiryMode === mode ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {enquiryMode === "new" ? (
                <Card className="p-4">
                  <div className="grid gap-4 lg:grid-cols-2">
                    <label className="block">
                      <span className="text-[15px] font-medium">Name</span>
                      <input
                        value={prospectName}
                        onChange={(e) => setProspectName(nameCaps(e.target.value))}
                        autoCapitalize="characters"
                        className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 uppercase outline-none focus:border-primary"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[15px] font-medium">Mobile number</span>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={prospectPhone}
                        onChange={(e) => setProspectPhone(e.target.value)}
                        className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 tabular-nums outline-none focus:border-primary"
                      />
                    </label>
                    <div className="lg:col-span-2 empty:hidden">
                      <DuplicateCustomer phone={prospectPhone} onUse={selectCustomer} />
                    </div>
                    <label className="block">
                      <span className="text-[15px] font-medium">
                        Area <span className="font-normal text-muted">(optional)</span>
                      </span>
                      <select
                        value={prospectAreaId}
                        onChange={(e) => setProspectAreaId(e.target.value)}
                        className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 outline-none focus:border-primary"
                      >
                        <option value="">Choose area</option>
                        {areas.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block lg:col-span-2">
                      <span className="text-[15px] font-medium">
                        Address <span className="font-normal text-muted">(optional)</span>
                      </span>
                      <textarea
                        value={prospectAddress}
                        onChange={(e) => setProspectAddress(e.target.value)}
                        rows={2}
                        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
                      />
                    </label>
                  </div>
                </Card>
              ) : (
                <CustomerFinder areas={areas} plans={plans} onSelect={selectCustomer} />
              )}
            </div>
          ) : (
            <>
              {initialProspect?.phone && <DuplicateCustomer phone={initialProspect.phone} onUse={selectCustomer} />}
              <CustomerFinder
                key={initialProspect ? "from-enquiry" : "search"}
                areas={areas}
                plans={plans}
                initialNew={initialProspect}
                onSelect={selectCustomer}
              />
            </>
          )}
        </Step>

        {showRest && (
          <>
            <Step n={n++} title="Details">
              {type === "complaint" && (
                <fieldset className="mb-4">
                  <legend className="text-[15px] font-medium">Complaint type</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {issueTypes.map((i) => (
                      <button
                        key={i.id}
                        type="button"
                        aria-pressed={issueTypeId === i.id}
                        onClick={() => setIssueTypeId(i.id)}
                        className={`min-h-10 rounded-full border px-4 text-[15px] font-medium ${
                          issueTypeId === i.id ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface"
                        }`}
                      >
                        {i.name}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}

              {type === "installation" && (
                <label className="mb-4 block">
                  <span className="text-[15px] font-medium">Plan</span>
                  <select
                    value={planId}
                    onChange={(e) => setPlanId(e.target.value)}
                    className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 outline-none focus:border-primary"
                  >
                    <option value="">Choose plan</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {planLabel(p)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block">
                <span className="text-[15px] font-medium">
                  {isEnquiry ? "What they asked" : "Description"}
                  {type === "installation" && <span className="font-normal text-muted"> (optional)</span>}
                </span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder={
                    type === "installation"
                      ? "Where to fix the router, anything to note…"
                      : type === "complaint"
                        ? "What the customer reported"
                        : ""
                  }
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
                />
              </label>
            </Step>

            {isEnquiry ? (
              <Step n={n++} title="Follow up">
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {(
                    [
                      [true, "Follow up on"],
                      [false, "Close now"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={followUp === v}
                      onClick={() => setFollowUp(v)}
                      className={`min-h-12 rounded-xl border-2 px-3 text-[15px] font-semibold ${
                        followUp === v ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {followUp && <VisitDatePicker value={followUpDate} onChange={setFollowUpDate} />}
              </Step>
            ) : (
              <>
                <Step n={n++} title="Visit date">
                  <VisitDatePicker value={visitDate} onChange={setVisitDate} />
                </Step>
                <Step n={n++} title="Assign to">
                  <StaffPicker
                    key={`${customer?.id ?? "new"}-${staff.length}`}
                    staff={staff}
                    areaId={customer?.areaId ?? ""}
                    areaName={customer?.areaName ?? ""}
                    value={assignedTo}
                    onChange={setAssignedTo}
                    allowLater
                  />
                </Step>
              </>
            )}

            {error && (
              <div className="mt-6">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
            <Button className="mt-6 w-full text-[17px] lg:w-auto lg:min-w-72" onClick={submit} loading={saving}>
              {submitLabel}
            </Button>
          </>
        )}
      </div>
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-2">
      <h2 className="mb-3 flex items-center gap-2.5 text-lg font-semibold">
        <span className="grid size-7 place-items-center rounded-full bg-ink text-sm text-bg">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function CustomerFinder({
  areas,
  plans,
  initialNew,
  onSelect,
}: {
  areas: Area[];
  plans: Plan[];
  initialNew?: Partial<CustomerInput>;
  onSelect: (c: CustomerRow) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerRow[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(Boolean(initialNew));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const r = await searchCustomers(q);
      setResults(r);
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  if (adding) {
    // Carry over what was searched: a landline (starts with 0), a mobile, or a name.
    const d = query.replace(/\D/g, "");
    const initial = initialNew ?? {
      landlineId: d.startsWith("0") && d.length >= 6 ? d : "",
      phone: /^[6-9]\d{9}$/.test(d) ? d : "",
      name: d.length === 0 ? query.trim() : "",
    };
    return (
      <Card className="p-4">
        <p className="mb-3 font-semibold">New customer</p>
        <CustomerForm
          areas={areas}
          plans={plans}
          isNew
          initial={initial}
          submitLabel="Save customer"
          cancelLabel="Back to search"
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            const c = await createCustomer(input);
            const full = await getCustomer(c.id);
            if (full) onSelect(full);
          }}
        />
      </Card>
    );
  }

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Search customer</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Landline ID, mobile or name"
          className="h-13 w-full rounded-xl border border-line bg-surface pl-12 pr-11 text-[17px] outline-none focus:border-primary"
        />
        {searching && <Loader2 className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted" />}
      </label>

      {results && results.length > 0 && (
        <Card className="mt-3 divide-y divide-line overflow-hidden">
          {results.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c)}
              className="block w-full px-4 py-3 text-left active:bg-surface-2 lg:hover:bg-surface-2"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-semibold">{customerName(c.name)}</span>
                <span className="shrink-0 font-mono text-[15px] tabular-nums">
                  {c.landlineId ? landlineText(c) : c.phone}
                </span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {addressLine(c.address, c.areaName)}
              </span>
            </button>
          ))}
        </Card>
      )}

      {results && results.length === 0 && !searching && (
        <p className="mt-3 px-1 text-[15px] text-muted">No customer found for &ldquo;{query.trim()}&rdquo;.</p>
      )}

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line font-semibold text-primary active:bg-primary-soft"
      >
        <UserPlus className="size-5" /> Add new customer
      </button>
    </div>
  );
}
