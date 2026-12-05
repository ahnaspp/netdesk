"use client";

import { useState } from "react";
import type { Area, Customer } from "@/lib/types";
import { LocationField } from "@/components/LocationField";
import { Button, ErrorNote } from "@/components/ui";

const inputCls =
  "mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 outline-none focus:border-primary disabled:bg-surface-2 disabled:text-muted";

/**
 * Customer details form, used when adding a customer (from the Customers
 * menu or while creating a ticket) and when editing one. The landline ID is
 * the customer's permanent ID, so it can only be entered when adding.
 */
export function CustomerForm({
  areas,
  initial,
  isNew,
  submitLabel,
  onSubmit,
  onCancel,
  cancelLabel = "Cancel",
}: {
  areas: Area[];
  initial?: Partial<Customer>;
  isNew: boolean;
  submitLabel: string;
  onSubmit: (c: Customer) => Promise<void>;
  onCancel?: () => void;
  cancelLabel?: string;
}) {
  const [form, setForm] = useState<Customer>({
    customerId: initial?.customerId ?? "",
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    address: initial?.address ?? "",
    areaId: initial?.areaId ?? "",
    location: initial?.location ?? null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set =
    (k: "customerId" | "name" | "phone" | "address" | "areaId") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const missing = [
      !form.customerId.trim() && "landline ID",
      !form.name.trim() && "name",
      !form.areaId && "area",
      !form.address.trim() && "address",
    ].filter(Boolean);
    if (missing.length) return setError(`Fill in the ${missing.join(", ")}.`);
    setSaving(true);
    try {
      await onSubmit(form);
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
          <span className="text-[15px] font-medium">Landline ID</span>
          <input
            inputMode="numeric"
            value={form.customerId}
            onChange={set("customerId")}
            disabled={!isNew}
            className={`${inputCls} font-mono tabular-nums`}
          />
          {!isNew && <span className="mt-1 block text-sm text-muted">The landline ID can&rsquo;t be changed.</span>}
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">Name</span>
          <input value={form.name} onChange={set("name")} autoCapitalize="words" className={inputCls} />
        </label>
        <label className="block">
          <span className="text-[15px] font-medium">
            Mobile number <span className="font-normal text-muted">(optional)</span>
          </span>
          <input type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} className={`${inputCls} tabular-nums`} />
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
