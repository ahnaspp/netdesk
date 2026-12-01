"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardCheck, RotateCw } from "lucide-react";
import { getMyTickets, getTodaySummary, type TodaySummary } from "@/lib/data/field";
import type { TicketSummary } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { TicketCard } from "@/components/TicketCard";
import { EmptyState, SectionTitle, SkeletonList } from "@/components/ui";

type Tab = "todo" | "done";

export default function MyTicketsPage() {
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);
  const [summary, setSummary] = useState<TodaySummary | null>(null);
  const [tab, setTab] = useState<Tab>("todo");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [t, s] = await Promise.all([getMyTickets(), getTodaySummary()]);
      setTickets(t);
      setSummary(s);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { working, todo, done } = useMemo(() => {
    const list = tickets ?? [];
    return {
      working: list.filter((t) => t.status === "in_progress"),
      // Earliest visit slot first; tickets with no fixed time go last.
      todo: list
        .filter((t) => t.status === "assigned")
        .sort(
          (a, b) =>
            (a.slotStart ?? "9999").localeCompare(b.slotStart ?? "9999") ||
            a.createdAt.localeCompare(b.createdAt),
        ),
      done: list
        .filter((t) => t.status === "completed")
        .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? "")),
    };
  }, [tickets]);

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });

  return (
    <>
      <PageHeader
        title={summary ? `Hello, ${summary.firstName}` : "My tickets"}
        subtitle={today}
        right={
          <button
            type="button"
            onClick={load}
            className="grid size-11 place-items-center rounded-full text-muted active:bg-surface"
            aria-label="Refresh tickets"
          >
            <RotateCw className={`size-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
        <TodayStats summary={summary} />

        <div className="mt-4 grid grid-cols-2 rounded-xl bg-surface-2 p-1 lg:max-w-sm" role="tablist">
          {(
            [
              ["todo", "To do", working.length + todo.length],
              ["done", "Completed", done.length],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-10 rounded-lg text-[15px] font-semibold transition ${
                tab === key ? "bg-surface text-ink shadow-sm" : "text-muted"
              }`}
            >
              {label}
              {tickets && <span className="ml-1.5 tabular-nums text-muted">{count}</span>}
            </button>
          ))}
        </div>

        {!tickets ? (
          <div className="mt-4">
            <SkeletonList />
          </div>
        ) : tab === "todo" ? (
          working.length + todo.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="size-8" />}
              title="No tickets right now"
              body="New tickets assigned to you will show up here. Tap refresh to check again."
            />
          ) : (
            <>
              {working.length > 0 && (
                <>
                  <SectionTitle>Onsite now</SectionTitle>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {working.map((t) => (
                      <TicketCard key={t.id} ticket={t} />
                    ))}
                  </div>
                </>
              )}
              {todo.length > 0 && (
                <>
                  <SectionTitle>Assigned to you</SectionTitle>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {todo.map((t) => (
                      <TicketCard key={t.id} ticket={t} />
                    ))}
                  </div>
                </>
              )}
            </>
          )
        ) : done.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="size-8" />}
            title="Nothing completed yet"
            body="Tickets you complete will be listed here."
          />
        ) : (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {done.map((t) => (
              <TicketCard key={t.id} ticket={t} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function TodayStats({ summary }: { summary: TodaySummary | null }) {
  const tiles = [
    { label: "Installations done", value: summary?.installationsDone },
    { label: "Complaints closed", value: summary?.complaintsClosed },
    {
      label: "Reached within slot",
      value: summary ? (summary.slotAdherence === null ? "–" : `${summary.slotAdherence}%`) : undefined,
    },
    {
      label: "Average time onsite",
      value: summary ? (summary.avgOnsiteMinutes === null ? "–" : formatMinutes(summary.avgOnsiteMinutes)) : undefined,
    },
  ];
  return (
    <section aria-label="Today">
      <h2 className="mb-2 px-1 text-[15px] font-semibold text-muted">Today</h2>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-line bg-surface px-3.5 py-3">
            <p className="text-[13px] font-medium leading-tight text-muted">{t.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {t.value === undefined ? <span className="inline-block h-7 w-10 animate-pulse rounded bg-surface-2" /> : t.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function formatMinutes(m: number) {
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
