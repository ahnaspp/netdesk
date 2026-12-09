"use client";

import { Minus, Plus } from "lucide-react";
import { unitLabel } from "@/lib/format";
import type { Item } from "@/lib/types";

/** Quantities typed so far, by item ID. Kept as text so "12." isn't lost mid-typing. */
export type ItemQuantities = Record<string, string>;

/** Turns typed quantities into rows; returns an error message if any is invalid. */
export function readQuantities(items: Item[], qty: ItemQuantities) {
  const rows = items.map((it) => ({ itemId: it.id, quantity: Number(qty[it.id] || 0) }));
  const invalid = rows.some((r) => Number.isNaN(r.quantity) || r.quantity < 0);
  return {
    rows,
    anyUsed: rows.some((r) => r.quantity > 0),
    error: invalid ? "Check the quantities. Use numbers only, like 2 or 12.5." : null,
  };
}

/** List of items with − / + steppers. Cable steps by 5 m, counted items by 1. */
export function ItemsEditor({
  items,
  value,
  onChange,
}: {
  items: Item[];
  value: ItemQuantities;
  onChange: (v: ItemQuantities) => void;
}) {
  const set = (itemId: string, v: string) => onChange({ ...value, [itemId]: v });
  const step = (it: Item, dir: 1 | -1) => {
    const next = Math.max(0, Number(value[it.id] || 0) + dir * (it.unit === "m" ? 5 : 1));
    set(it.id, next === 0 ? "" : String(next));
  };

  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {items.map((it) => {
        const v = value[it.id] ?? "";
        const n = Number(v || 0);
        return (
          <div key={it.id} className="flex items-center gap-3 px-4 py-2.5">
            <label htmlFor={`qty-${it.id}`} className={`min-w-0 flex-1 text-[17px] ${n > 0 ? "font-semibold" : ""}`}>
              {it.name}
            </label>
            <div className="flex items-center rounded-xl border border-line bg-surface-2">
              <button
                type="button"
                onClick={() => step(it, -1)}
                disabled={n <= 0}
                className="grid size-11 place-items-center text-primary disabled:text-muted/40"
                aria-label={`Less ${it.name}`}
              >
                <Minus className="size-5" />
              </button>
              <input
                id={`qty-${it.id}`}
                inputMode={it.unit === "m" ? "decimal" : "numeric"}
                value={v}
                placeholder="0"
                onChange={(e) => set(it.id, e.target.value.replace(/[^0-9.]/g, ""))}
                onFocus={(e) => e.target.select()}
                className="w-12 bg-transparent text-center text-lg font-semibold tabular-nums outline-none placeholder:text-muted/50"
              />
              <span className="w-6 text-sm text-muted">{unitLabel[it.unit]}</span>
              <button
                type="button"
                onClick={() => step(it, 1)}
                className="grid size-11 place-items-center text-primary"
                aria-label={`More ${it.name}`}
              >
                <Plus className="size-5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
