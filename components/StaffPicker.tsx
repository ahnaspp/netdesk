"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { FieldStaffOption } from "@/lib/data/office";

/**
 * Lists field staff for the customer's area first, with how many open tickets
 * each has, so office staff can pick whoever is free. Staff from other areas
 * stay hidden behind a toggle for when nobody local is available.
 */
export function StaffPicker({
  staff,
  areaId,
  areaName,
  value,
  onChange,
  allowLater,
}: {
  staff: FieldStaffOption[];
  areaId: string;
  areaName: string;
  value: string | null;
  onChange: (id: string | null) => void;
  allowLater?: boolean;
}) {
  const local = staff.filter((s) => s.areaId === areaId);
  const others = staff.filter((s) => s.areaId !== areaId);
  const [showOthers, setShowOthers] = useState(() => others.some((s) => s.id === value));

  return (
    <div className="space-y-2">
      {local.length === 0 && (
        <p className="rounded-xl bg-amber-soft px-4 py-3 text-[15px] text-amber-ink">
          No field staff are set up for {areaName}. Choose someone from another area or assign later.
        </p>
      )}
      {local.map((s) => (
        <Option key={s.id} s={s} selected={value === s.id} onSelect={() => onChange(s.id)} />
      ))}

      {others.length > 0 &&
        (showOthers ? (
          <>
            <p className="px-1 pt-2 text-sm font-medium text-muted">Other areas</p>
            {others.map((s) => (
              <Option key={s.id} s={s} selected={value === s.id} onSelect={() => onChange(s.id)} showArea />
            ))}
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowOthers(true)}
            className="min-h-11 px-1 text-[15px] font-semibold text-primary"
          >
            Show staff from other areas ({others.length})
          </button>
        ))}

      {allowLater && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-pressed={value === null}
          className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
            value === null ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
          }`}
        >
          <Radio on={value === null} />
          <span>
            <span className="block font-semibold">Assign later</span>
            <span className="block text-sm text-muted">The ticket waits in Unassigned.</span>
          </span>
        </button>
      )}
    </div>
  );
}

function Option({
  s,
  selected,
  onSelect,
  showArea,
}: {
  s: FieldStaffOption;
  selected: boolean;
  onSelect: () => void;
  showArea?: boolean;
}) {
  const load =
    s.openTickets === 0 ? "No open jobs" : s.openTickets === 1 ? "1 open job" : `${s.openTickets} open jobs`;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${
        selected ? "border-primary bg-primary-soft/50" : "border-line bg-surface"
      }`}
    >
      <Radio on={selected} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-semibold">{s.fullName}</span>
          <span
            className={`flex shrink-0 items-center gap-1 text-xs font-semibold ${s.online ? "text-green" : "text-muted"}`}
          >
            <span className={`size-2 rounded-full ${s.online ? "bg-green" : "bg-line"}`} />
            {s.online ? "Online" : "Offline"}
          </span>
        </span>
        <span className="block text-sm text-muted">
          {showArea && s.areaName ? `${s.areaName}, ` : ""}
          {load}
        </span>
      </span>
      {s.workingNow ? (
        <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
          On a job
        </span>
      ) : s.openTickets === 0 ? (
        <span className="shrink-0 rounded-full bg-green-soft px-2.5 py-1 text-xs font-semibold text-green">Free</span>
      ) : null}
    </button>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span
      className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
        on ? "border-primary bg-primary text-primary-ink" : "border-line"
      }`}
      aria-hidden
    >
      {on && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  );
}
