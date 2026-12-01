"use client";

import { useState } from "react";
import { VISIT_SLOTS } from "@/lib/config";
import { slotHoursLabel } from "@/lib/format";

export interface SlotValue {
  start: string;
  end: string;
}

const DAYS_AHEAD = 7;

function dayStart(offset: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

function atHour(day: Date, hour: number) {
  const d = new Date(day);
  d.setHours(hour, 0, 0, 0);
  return d;
}

/**
 * Pick a day, then one of the slots from VISIT_SLOTS in lib/config.ts.
 * Today's slots that have already ended can't be chosen.
 */
export function SlotPicker({
  value,
  onChange,
}: {
  value: SlotValue | null;
  onChange: (v: SlotValue | null) => void;
}) {
  const initialOffset = value
    ? Math.max(0, Math.round((new Date(value.start).setHours(0, 0, 0, 0) - dayStart(0).getTime()) / 86_400_000))
    : 0;
  const [dayOffset, setDayOffset] = useState(Math.min(initialOffset, DAYS_AHEAD - 1));
  const day = dayStart(dayOffset);
  const now = Date.now();

  const dayLabel = (offset: number) => {
    if (offset === 0) return "Today";
    if (offset === 1) return "Tomorrow";
    return dayStart(offset).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
  };

  return (
    <div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
        {Array.from({ length: DAYS_AHEAD }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={dayOffset === i}
            onClick={() => setDayOffset(i)}
            className={`h-10 shrink-0 rounded-full border px-4 text-[15px] font-semibold ${
              dayOffset === i ? "border-ink bg-ink text-bg" : "border-line bg-surface"
            }`}
          >
            {dayLabel(i)}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {VISIT_SLOTS.map(([from, to]) => {
          const start = atHour(day, from);
          const end = atHour(day, to);
          const past = end.getTime() <= now;
          const selected = value?.start === start.toISOString();
          return (
            <button
              key={from}
              type="button"
              disabled={past}
              aria-pressed={selected}
              onClick={() => onChange({ start: start.toISOString(), end: end.toISOString() })}
              className={`min-h-12 rounded-xl border-2 px-2 text-[15px] font-semibold tabular-nums disabled:border-line disabled:bg-surface-2 disabled:text-muted/50 ${
                selected ? "border-primary bg-primary-soft/50 text-primary" : "border-line bg-surface"
              }`}
            >
              {slotHoursLabel(from, to)}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => onChange(null)}
          className={`min-h-12 rounded-xl border-2 px-2 text-[15px] font-semibold ${
            value === null ? "border-primary bg-primary-soft/50 text-primary" : "border-line bg-surface text-muted"
          }`}
        >
          No fixed time
        </button>
      </div>
    </div>
  );
}
