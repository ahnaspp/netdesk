"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { searchCustomers, type CustomerRow } from "@/lib/data/office";
import { customerName, landlineText } from "@/lib/format";

/**
 * Warns when a mobile number already belongs to a customer, so a new person's
 * enquiry (or its conversion) doesn't create the same customer twice.
 */
export function DuplicateCustomer({ phone, onUse }: { phone: string; onUse: (c: CustomerRow) => void }) {
  const digits = phone.replace(/\D/g, "").slice(-10);
  const [matches, setMatches] = useState<CustomerRow[]>([]);

  useEffect(() => {
    let live = true;
    if (digits.length !== 10) {
      setMatches([]);
      return;
    }
    searchCustomers(digits).then((rows) => {
      if (live) setMatches(rows.filter((c) => c.phone.replace(/\D/g, "").slice(-10) === digits));
    });
    return () => {
      live = false;
    };
  }, [digits]);

  if (matches.length === 0) return null;
  return (
    <div className="space-y-2" role="status">
      {matches.map((c) => (
        <div key={c.id} className="flex items-center gap-3 rounded-xl border border-amber/40 bg-amber-soft p-3">
          <UserRound className="size-5 shrink-0 text-amber-ink" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-amber-ink">Already a customer: {customerName(c.name)}</span>
            <span className="block truncate text-sm text-amber-ink/80">
              {landlineText(c)}
              {c.areaName && ` · ${c.areaName}`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onUse(c)}
            className="min-h-10 shrink-0 rounded-lg border border-amber/50 bg-surface px-3 text-sm font-semibold text-amber-ink active:bg-amber-soft"
          >
            Use existing
          </button>
        </div>
      ))}
    </div>
  );
}
