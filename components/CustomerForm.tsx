"use client";

import { useState } from "react";
import type { CustomerInput } from "@/lib/data/office";
import { nameCaps, PLAN_PERIODS } from "@/lib/format";

const OTHER = "__other__";
import type { Area, Plan } from "@/lib/types";
import { LocationField } from "@/components/LocationField";
import { Button, ErrorNote } from "@/components/ui";

const inputCls =
  "mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 outline-none focus:border-primary disabled:bg-surface-2 disabled:text-muted";

const Optional = () => <span className="font-normal text-muted"> (optional)</span>;

/**
 * Customer details form, used when adding a customer (from the Customers
 * menu or while creating a job or enquiry) and when editing one.
 * Only the mobile number is needed; everything else is optional. A landline ID can be added later, but once saved it can't be
 * changed.
 */
export function CustomerForm({
  areas,
  plans,
  initial,
  isNew,
  submitLabel,
  onSubmit,
  onCancel,
  cancelLabel = "Cancel",
}: {
  areas: Area[];
  plans: Plan[];
  initial?: Partial<CustomerInput>;
  isNew: boolean;
  submitLabel: string;
  onSubmit: (c: CustomerInput) => Promise<void>;
  onCancel?: () => void;
  cancelLabel?: string;
}) {
  const [form, setForm] = useState({
    landlineId: initial?.landlineId ?? "",
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    address: initial?.address ?? "",
    areaId: initial?.areaId ?? "",
    planId: initial?.planId ?? "",
    location: initial?.location ?? null,
    email: initial?.email ?? "",
    planPeriod: initial?.planPeriod ?? "",
    // "Other": a period that isn't in the list, typed in a text box.
    periodOther: Boolean(initial?.planPeriod && !PLAN_PERIODS.includes(initial.planPeriod)),
    planCost: initial?.planCost != null ? String(initial.planCost) : "",
    // Typed without the minus sign, like on the field staff job screen.
    opticalPower: initial?.opticalPower != null ? String(Math.abs(initial.opticalPower)) : "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A landline ID saved earlier is locked; an empty one can still be added.
  const landlineLocked = !isNew && Boolean(initial?.landlineId);

  const set =
    (k: "landlineId" | "name" | "phone" | "address" | "areaId" | "planId" | "email" | "planPeriod") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.phone.trim()) return setError("Enter the mobile number.");
    setSaving(true);
    try {
      const { periodOther: _other, ...values } = form;
      await onSubmit({
        ...values,
        landlineId: form.landlineId || null,
        planId: form.planId || null,
        opticalPower: form.opticalPower ? Number(form.opticalPower) : null,
        email: form.email.trim() || null,
        planPeriod: form.planPeriod.trim() || null,
        planCost: form.planCost ? Number(form.planCost) : null,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="text-[15px] font-medium">
            Landline ID
            {!landlineLocked && <Optional />}
          </span>
          <input
            inputMode="numeric"
            value={form.landlineId}
            onChange={set("landlineId")}
            disabled={landlineLocked}
            className={`${inputCls} font-mono tabular-nums`}
          />
          {landlineLocked && <span className="mt-1 block text-sm text-muted">The landline ID can&rsquo;t be changed.</span>}
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Name
            <Optional />
          </span>
          <input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: nameCaps(e.target.value) }))}
            autoCapitalize="characters"
            className={`${inputCls} uppercase`}
          />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Mobile number
          </span>
          <input type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} className={`${inputCls} tabular-nums`} />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Email
            <Optional />
          </span>
          <input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="off"
            value={form.email}
            onChange={set("email")}
            className={inputCls}
          />
        </label>
        <label className="block lg:col-span-2">
          <span className="text-[15px] font-medium">
            Address
            <Optional />
          </span>
          <textarea
            value={form.address}
            onChange={set("address")}
            rows={2}
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Area
            <Optional />
          </span>
          <select value={form.areaId} onChange={set("areaId")} className={inputCls}>
            <option value="">No area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Plan
            <Optional />
          </span>
          <select value={form.planId} onChange={set("planId")} className={inputCls}>
            <option value="">No plan</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Plan period
            <Optional />
          </span>
          <select
            value={form.periodOther ? OTHER : form.planPeriod}
            onChange={(e) => {
              const v = e.target.value;
              setForm((f) => (v === OTHER ? { ...f, periodOther: true, planPeriod: "" } : { ...f, periodOther: false, planPeriod: v }));
            }}
            className={inputCls}
          >
            <option value="">Not set</option>
            {PLAN_PERIODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
            <option value={OTHER}>Other…</option>
          </select>
          {form.periodOther && (
            <>
              <input
                value={form.planPeriod}
                onChange={set("planPeriod")}
                placeholder="13 months"
                aria-label="Other plan period"
                autoFocus
                className={inputCls}
              />
              <span className="mt-1 block text-sm text-muted">For example 13 months or 97 days</span>
            </>
          )}
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Plan cost
            <Optional />
          </span>
          <span className="mt-1.5 flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 focus-within:border-primary">
            <span className="font-semibold text-muted" aria-hidden>
              ₹
            </span>
            <input
              inputMode="decimal"
              value={form.planCost}
              onChange={(e) => setForm((f) => ({ ...f, planCost: e.target.value.replace(/[^0-9.]/g, "") }))}
              placeholder="599"
              className="min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-muted/50"
            />
          </span>
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Optical power
            <Optional />
          </span>
          <span className="mt-1.5 flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 focus-within:border-primary">
            <span className="font-semibold text-muted" aria-hidden>
              −
            </span>
            <input
              inputMode="decimal"
              value={form.opticalPower}
              onChange={(e) => setForm((f) => ({ ...f, opticalPower: e.target.value.replace(/[^0-9.]/g, "") }))}
              placeholder="18.5"
              className="min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-muted/50"
            />
            <span className="text-muted">dBm</span>
          </span>
        </label>
        <div className="lg:col-span-2">
          <LocationField value={form.location} onChange={(location) => setForm((f) => ({ ...f, location }))} />
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <div className="mt-5 flex gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} className="flex-1 lg:flex-none">
            {cancelLabel}
          </Button>
        )}
        <Button type="submit" loading={saving} className="flex-1 lg:min-w-48 lg:flex-none">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
