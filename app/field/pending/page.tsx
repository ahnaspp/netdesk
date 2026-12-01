"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, PackageCheck } from "lucide-react";
import { getItemsPendingTickets } from "@/lib/data/field";
import type { TicketSummary } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { TicketCard } from "@/components/TicketCard";
import { EmptyState, SkeletonList } from "@/components/ui";

export default function ItemsPendingPage() {
  return (
    <>
      <PageHeader title="Items pending" subtitle="Completed jobs that need the items used" />
      <Suspense>
        <PendingList />
      </Suspense>
    </>
  );
}

function PendingList() {
  const saved = useSearchParams().get("saved");
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);

  useEffect(() => {
    getItemsPendingTickets().then(setTickets);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
      {saved && (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green"
        >
          <CheckCircle2 className="size-5 shrink-0" /> Items saved for {saved}.
        </p>
      )}

      {!tickets ? (
        <SkeletonList count={2} />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<PackageCheck className="size-8" />}
          title="All caught up"
          body="Every completed job has its items added. Jobs you complete will appear here until you add their items."
        />
      ) : (
        <>
          <p className="mb-3 px-1 text-[15px] text-muted">
            {tickets.length === 1 ? "1 job" : `${tickets.length} jobs`} waiting, oldest first.
          </p>
          <div className="grid gap-3 lg:grid-cols-2">
            {tickets.map((t) => (
              <TicketCard key={t.id} ticket={t} href={`/field/tickets/${t.id}/items`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
