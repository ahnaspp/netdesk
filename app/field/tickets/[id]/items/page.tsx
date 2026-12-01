"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { getActiveItems, getTicket, submitTicketItems } from "@/lib/data/field";
import { formatLandline, unitLabel } from "@/lib/format";
import type { Item, TicketDetail } from "@/lib/types";
import { needsItems } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { Button, Card, ErrorNote } from "@/components/ui";

export default function ItemsEntryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [ticket, setTicket] = useState<TicketDetail | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  // Quantities are kept as text so a half-typed "12." isn't lost while typing.
  const [qty, setQty] = useState<Record<string, string>>({});
  const [noneUsed, setNoneUsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getTicket(id), getActiveItems()]).then(([t, list]) => {
      setTicket(t);
      setItems(list);
    });
  }, [id]);

  const parsed = items.map((it) => ({ item: it, value: Number(qty[it.id] || 0) }));
  const invalid = parsed.some((p) => Number.isNaN(p.value) || p.value < 0);
  const anyUsed = parsed.some((p) => p.value > 0);

  const setValue = (itemId: string, v: string) => {
    setQty((q) => ({ ...q, [itemId]: v }));
    if (Number(v) > 0) setNoneUsed(false);
  };
  const step = (itemId: string, delta: number) => {
    const next = Math.max(0, Number(qty[itemId] || 0) + delta);
    setValue(itemId, next === 0 ? "" : String(next));
  };

  const save = async () => {
    setError(null);
    if (invalid) return setError("Check the quantities. Use numbers only, like 2 or 12.5.");
    if (!anyUsed && !noneUsed) return setError("Enter the items used, or tick “No items were used”.");
    setSaving(true);
    try {
      await submitTicketItems(
        id,
        parsed.map((p) => ({ itemId: p.item.id, quantity: p.value })),
      );
      router.replace(`/field/pending?saved=${encodeURIComponent(ticket!.ticketNo)}`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  if (ticket === undefined) {
    return (
      <>
        <PageHeader title="Items used" backHref="/field/pending" />
        <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
          <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }

  if (ticket === null || !needsItems(ticket)) {
    return (
      <>
        <PageHeader title="Items used" backHref="/field/pending" />
        <p className="mx-auto max-w-3xl px-6 pt-8 text-muted">
          {ticket === null
            ? "This ticket isn’t assigned to you, or it no longer exists."
            : "Items for this ticket have already been added. Ask the office if anything needs correcting."}
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Items used"
        subtitle={`${ticket.ticketNo}, ${ticket.customer.name}`}
        backHref="/field/pending"
      />

      <div className="mx-auto max-w-3xl px-4 pt-4 pb-dock lg:px-6">
        <p className="px-1 text-[15px] text-muted">
          Landline {formatLandline(ticket.customer.customerId)}. Enter everything you used on this job.
        </p>

        <Card className="mt-4 divide-y divide-line">
          {items.map((it) => {
            const value = qty[it.id] ?? "";
            const n = Number(value || 0);
            return (
              <div key={it.id} className="flex items-center gap-3 px-4 py-3">
                <label htmlFor={`qty-${it.id}`} className="min-w-0 flex-1">
                  <span className={`block text-[17px] ${n > 0 ? "font-semibold" : ""}`}>{it.name}</span>
                  <span className="text-sm text-muted">
                    {it.unit === "m" ? "In meters" : "Count"}
                  </span>
                </label>
                <div className="flex items-center rounded-xl border border-line bg-surface-2">
                  <button
                    type="button"
                    onClick={() => step(it.id, it.unit === "m" ? -5 : -1)}
                    disabled={n <= 0}
                    className="grid size-12 place-items-center text-primary disabled:text-muted/40"
                    aria-label={`Less ${it.name}`}
                  >
                    <Minus className="size-5" />
                  </button>
                  <input
                    id={`qty-${it.id}`}
                    inputMode={it.unit === "m" ? "decimal" : "numeric"}
                    value={value}
                    placeholder="0"
                    onChange={(e) => setValue(it.id, e.target.value.replace(/[^0-9.]/g, ""))}
                    onFocus={(e) => e.target.select()}
                    className="w-14 bg-transparent text-center text-lg font-semibold tabular-nums outline-none placeholder:text-muted/50"
                  />
                  <span className="w-6 text-sm text-muted">{unitLabel[it.unit]}</span>
                  <button
                    type="button"
                    onClick={() => step(it.id, it.unit === "m" ? 5 : 1)}
                    className="grid size-12 place-items-center text-primary"
                    aria-label={`More ${it.name}`}
                  >
                    <Plus className="size-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </Card>

        <label className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <input
            type="checkbox"
            checked={noneUsed}
            disabled={anyUsed}
            onChange={(e) => setNoneUsed(e.target.checked)}
            className="size-5 accent-[var(--primary)]"
          />
          <span className={`text-[15px] ${anyUsed ? "text-muted" : ""}`}>No items were used on this job</span>
        </label>

        <p className="mt-4 px-1 text-sm text-muted">
          Items can&rsquo;t be changed after saving. If something is wrong later, ask the office to correct it.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-safe backdrop-blur lg:left-64">
        <div className="mx-auto max-w-3xl px-4 py-3 lg:px-6">
          {error && (
            <div className="mb-3">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <Button className="w-full text-[17px]" onClick={save} loading={saving}>
            Save items
          </Button>
        </div>
      </div>
    </>
  );
}
