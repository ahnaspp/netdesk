"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getPastJobs, getTicket, type PastJob } from "@/lib/data/field";
import { PageHeader } from "@/components/PageHeader";
import { PastJobList } from "@/components/PastJobs";
import { customerName } from "@/lib/format";

/** The customer's earlier completed jobs, opened from a field job page. */
export default function PreviousJobsPage() {
  const { id } = useParams<{ id: string }>();
  const [jobs, setJobs] = useState<PastJob[] | null>(null);
  const [customer, setCustomer] = useState<string | undefined>(undefined);

  useEffect(() => {
    Promise.all([getPastJobs(id), getTicket(id)]).then(([past, t]) => {
      setJobs(past);
      setCustomer(t?.customer ? customerName(t.customer.name) : undefined);
    });
  }, [id]);

  return (
    <>
      <PageHeader title="Previous jobs" subtitle={customer} backHref={`/field/tickets/${id}`} />
      <div className="mx-auto max-w-3xl px-4 pt-4 pb-10 lg:px-6">
        {jobs ? (
          <PastJobList jobs={jobs} />
        ) : (
          <div className="space-y-3">
            <div className="h-32 animate-pulse rounded-2xl border border-line bg-surface" />
            <div className="h-32 animate-pulse rounded-2xl border border-line bg-surface" />
          </div>
        )}
      </div>
    </>
  );
}
