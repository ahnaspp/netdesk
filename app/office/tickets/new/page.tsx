"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, MapPin, Phone, Search, UserPlus } from "lucide-react";
import {
  createCustomer,
  createTicket,
  getAreas,
  getFieldStaff,
  getIssueTypes,
  getOpenTicketsForCustomer,
  searchCustomers,
  type FieldStaffOption,
  type OfficeTicket,
} from "@/lib/data/office";
import { formatLandline, typeLabel } from "@/lib/format";
import type { Area, Customer, IssueType, TicketType } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StaffPicker } from "@/components/StaffPicker";
import { VisitDatePicker } from "@/components/VisitDatePicker";
import { dateKeyFromToday } from "@/lib/format";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { Button, Card, ErrorNote } from "@/components/ui";

type FoundCustomer = Customer & { areaName: string };

const inputCls =
  "mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 outline-none focus:border-primary";

export default function NewTicketPage() {
  const router = useRouter();
  const [areas, setAreas] = useState<Area[]>([]);
  const [issueTypes, setIssueTypes] = useState<IssueType[]>([]);

  const [customer, setCustomer] = useState<FoundCustomer | null>(null);
  const [openTickets, setOpenTickets] = useState<OfficeTicket[]>([]);
  const [staff, setStaff] = useState<FieldStaffOption[]>([]);

  const [type, setType] = useState<TicketType>("complaint");
  const [issueTypeId, setIssueTypeId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [enquiryMode, setEnquiryMode] = useState<"resolve" | "field">("resolve");
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [visitDate, setVisitDate] = useState(() => dateKeyFromToday(0));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAreas().then(setAreas);
    getIssueTypes().then(setIssueTypes);
  }, []);

  const selectCustomer = async (c: FoundCustomer) => {
    setCustomer(c);
    setError(null);
    setStaff([]);
    setAssignedTo(null);
    const [open, fieldStaff] = await Promise.all([getOpenTicketsForCustomer(c.customerId), getFieldStaff(c.areaId)]);
    setOpenTickets(open);
    setStaff(fieldStaff);
    // Suggest the least busy staff member in the customer's area.
    setAssignedTo(fieldStaff.find((s) => s.areaId === c.areaId)?.id ?? null);
  };

  const needsField = type !== "enquiry" || enquiryMode === "field";

  const submit = async () => {
    if (!customer) return;
    setError(null);
    if (type === "complaint" && !issueTypeId) return setError("Choose the type of complaint.");
    if (!description.trim()) return setError("Add a short description of the request.");
    setSaving(true);
    try {
      const t = await createTicket({
        customerId: customer.customerId,
        type,
        issueTypeId,
        description,
        assignedTo: needsField ? assignedTo : null,
        resolveNow: type === "enquiry" && enquiryMode === "resolve",
        visitDate: needsField ? visitDate : null,
      });
      router.replace(`/office/tickets/${t.id}?created=1`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const submitLabel =
    type === "enquiry" && enquiryMode === "resolve"
      ? "Save and close enquiry"
      : needsField && assignedTo
        ? `Create and assign to ${staff.find((s) => s.id === assignedTo)?.fullName.split(" ")[0] ?? ""}`
        : "Create ticket";

  return (
    <>
      <PageHeader title="New ticket" subtitle="For a customer call" />

      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        <Step n={1} title="Customer">
          {customer ? (
            <>
              <Card className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">{customer.name}</p>
                    <p className="font-mono text-[17px] tabular-nums">{formatLandline(customer.customerId)}</p>
                  </div>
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
                </div>
                <p className="mt-2 flex items-start gap-2 text-[15px] text-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  {customer.address}, {customer.areaName}
                </p>
                <p className="mt-1 flex items-center gap-2 text-[15px] text-muted">
                  <Phone className="size-4 shrink-0" />
                  {customer.phone}
                </p>
              </Card>

              {openTickets.length > 0 && (
                <div className="mt-3 rounded-2xl border border-amber/40 bg-amber-soft p-4 text-amber-ink">
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="size-5 shrink-0" />
                    {openTickets.length === 1
                      ? "This customer already has an open ticket"
                      : `This customer already has ${openTickets.length} open tickets`}
                  </p>
                  <ul className="mt-2 space-y-1 text-[15px]">
                    {openTickets.map((t) => (
                      <li key={t.id}>
                        <Link href={`/office/tickets/${t.id}`} className="font-semibold underline underline-offset-2">
                          {t.ticketNo}
                        </Link>
                        {", "}
                        {t.issueType?.name ?? typeLabel[t.type]}
                        {t.assignee ? `, with ${t.assignee.fullName}` : ", not assigned"}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-sm">If the customer is calling about the same problem, open that ticket instead.</p>
                </div>
              )}
            </>
          ) : (
            <CustomerFinder areas={areas} onSelect={selectCustomer} />
          )}
        </Step>

        {customer && (
          <>
            <Step n={2} title="Request">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Ticket type">
                {(Object.keys(typeLabel) as TicketType[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={type === k}
                    onClick={() => setType(k)}
                    className={`flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3 text-center text-sm font-semibold ${
                      type === k ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                    }`}
                  >
                    <TicketTypeIcon type={k} />
                    {k === "installation" ? "Installation" : typeLabel[k]}
                  </button>
                ))}
              </div>

              {type === "complaint" && (
                <fieldset className="mt-4">
                  <legend className="text-[15px] font-medium">Complaint type</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {issueTypes.map((i) => (
                      <button
                        key={i.id}
                        type="button"
                        aria-pressed={issueTypeId === i.id}
                        onClick={() => setIssueTypeId(i.id)}
                        className={`min-h-10 rounded-full border px-4 text-[15px] font-medium ${
                          issueTypeId === i.id
                            ? "border-primary bg-primary text-primary-ink"
                            : "border-line bg-surface"
                        }`}
                      >
                        {i.name}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}

              <label className="mt-4 block">
                <span className="text-[15px] font-medium">Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder={
                    type === "installation"
                      ? "Plan, where to fix the router, anything to note…"
                      : type === "complaint"
                        ? "What the customer reported"
                        : "What the customer asked and what you told them"
                  }
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
                />
              </label>
            </Step>

            {type === "enquiry" && (
              <Step n={3} title="Next step">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["resolve", "Answered on the call"],
                      ["field", "Send field staff"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={enquiryMode === k}
                      onClick={() => setEnquiryMode(k)}
                      className={`min-h-12 rounded-xl border-2 px-3 text-[15px] font-semibold ${
                        enquiryMode === k ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {!needsField && (
                  <p className="mt-3 px-1 text-[15px] text-muted">The enquiry is saved and closed straight away.</p>
                )}
              </Step>
            )}

            {needsField && (
              <>
                <Step n={type === "enquiry" ? 4 : 3} title="Visit date">
                  <VisitDatePicker value={visitDate} onChange={setVisitDate} />
                </Step>
                <Step n={type === "enquiry" ? 5 : 4} title="Assign to">
                  <StaffPicker
                    key={`${customer.customerId}-${staff.length}`}
                    staff={staff}
                    areaId={customer.areaId}
                    areaName={customer.areaName}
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

function CustomerFinder({ areas, onSelect }: { areas: Area[]; onSelect: (c: FoundCustomer) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoundCustomer[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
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
    const digitsOnly = query.replace(/\D/g, "");
    return (
      <NewCustomerForm
        areas={areas}
        initialId={digitsOnly.length >= 6 ? digitsOnly : ""}
        initialName={digitsOnly.length === 0 ? query.trim() : ""}
        onCancel={() => setAdding(false)}
        onSaved={onSelect}
      />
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
          placeholder="Landline ID, phone or name"
          className="h-13 w-full rounded-xl border border-line bg-surface pl-12 pr-11 text-[17px] outline-none focus:border-primary"
        />
        {searching && (
          <Loader2 className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted" />
        )}
      </label>

      {results && results.length > 0 && (
        <Card className="mt-3 divide-y divide-line overflow-hidden">
          {results.map((c) => (
            <button
              key={c.customerId}
              type="button"
              onClick={() => onSelect(c)}
              className="block w-full px-4 py-3 text-left active:bg-surface-2 lg:hover:bg-surface-2"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="shrink-0 font-mono text-[15px] tabular-nums">{formatLandline(c.customerId)}</span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {c.address}, {c.areaName}
              </span>
            </button>
          ))}
        </Card>
      )}

      {results && results.length === 0 && !searching && (
        <p className="mt-3 px-1 text-[15px] text-muted">No customer found for &ldquo;{query.trim()}&rdquo;.</p>
      )}

      {results && !searching && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line font-semibold text-primary active:bg-primary-soft"
        >
          <UserPlus className="size-5" /> Add new customer
        </button>
      )}
    </div>
  );
}

function NewCustomerForm({
  areas,
  initialId,
  initialName,
  onCancel,
  onSaved,
}: {
  areas: Area[];
  initialId: string;
  initialName: string;
  onCancel: () => void;
  onSaved: (c: FoundCustomer) => void;
}) {
  const [form, setForm] = useState({
    customerId: initialId,
    name: initialName,
    phone: "",
    address: "",
    areaId: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setError(null);
    const missing = [
      !form.customerId.trim() && "landline ID",
      !form.name.trim() && "name",
      !form.phone.trim() && "phone",
      !form.address.trim() && "address",
      !form.areaId && "area",
    ].filter(Boolean);
    if (missing.length) return setError(`Fill in the ${missing.join(", ")}.`);
    setSaving(true);
    try {
      const c = await createCustomer(form);
      onSaved({ ...c, areaName: areas.find((a) => a.id === c.areaId)?.name ?? "" });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Card className="p-4">
      <p className="font-semibold">New customer</p>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="text-[15px] font-medium">Landline ID</span>
          <input inputMode="numeric" value={form.customerId} onChange={set("customerId")} className={`${inputCls} font-mono tabular-nums`} />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">Name</span>
          <input value={form.name} onChange={set("name")} autoCapitalize="words" className={inputCls} />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">Mobile number</span>
          <input type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} className={inputCls} />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">Area</span>
          <select value={form.areaId} onChange={set("areaId")} className={inputCls}>
            <option value="">Choose area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block lg:col-span-2">
          <span className="text-[15px] font-medium">Address</span>
          <textarea
            value={form.address}
            onChange={set("address")}
            rows={2}
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
          />
        </label>
      </div>
      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" onClick={onCancel} className="flex-1 lg:flex-none">
          Back to search
        </Button>
        <Button onClick={save} loading={saving} className="flex-1 lg:flex-none">
          Save customer
        </Button>
      </div>
    </Card>
  );
}
