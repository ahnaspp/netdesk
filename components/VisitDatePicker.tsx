"use client";

import { dateKeyFromToday, formatVisitDate } from "@/lib/format";

/** Quick picks shown as chips: today and the next few days. */
const QUICK_DAYS = 5;

/**
 * Pick the visit date: a chip for today and the next few days, or any later
 * date from the calendar. Value is YYYY-MM-DD.
 */
export function VisitDatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const today = dateKeyFromToday(0);
  const quick = Array.from({ length: QUICK_DAYS }, (_, i) => dateKeyFromToday(i));
  const fromCalendar = value !== "" && !quick.includes(value);

  return (
    <div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
        {quick.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            className={`h-11 shrink-0 rounded-full border px-4 text-[15px] font-semibold ${
              value === key ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface"
            }`}
          >
            {formatVisitDate(key)}
          </button>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="text-[15px] font-medium">Or pick a date</span>
        <span
          className={`mt-1.5 flex h-12 items-center rounded-xl border-2 bg-surface px-4 lg:max-w-xs ${
            fromCalendar ? "border-primary" : "border-line"
          }`}
        >
          <input
            type="date"
            min={today}
            value={value}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent outline-none"
          />
        </span>
      </label>
    </div>
  );
}
