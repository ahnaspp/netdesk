"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, ClipboardList, MapPin, Plus, RotateCw, Search, UserRound } from "lucide-react";
import { getAreas, listTickets, type OfficeTicket } from "@/lib/data/office";
import { listStaff, type StaffRow } from "@/lib/data/admin";
import { formatLandline, timeAgo, typeLabel } from "@/lib/format";
import type { Area, TicketStatus, TicketType } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { EmptyState, SkeletonList } from "@/components/ui";
import { VisitDateLine } from "@/components/VisitDateLine";

type StatusFilter = "active" | TicketStatus | "all";

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "open", label: "Unassigned" },
  { key: "assigned", label: "Assigned" },
  { key: "in_progress", label: "Onsite" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const STATUS_KEYS = STATUS_FILTERS.map((f) => f.key);
const TYPE_KEYS = Object.keys(typeLabel) as TicketType[];
const ACTIVE: TicketStatus[] = ["open", "assigned", "in_progress"];

interface Props {
  /** Where ticket links go, for example the office or admin tickets path. */
  basePath: string;
  /** Show the New ticket button (office staff). */
  canCreate?: boolean;
  /** Show the filter by field staff (admin). */
  staffFilter?: boolean;
}

/**
 * All tickets with search, status chips and type, area (and optionally staff)
 * filters. Used by office staff and admins. Filters are kept in the address,
 * so they're still set after opening a ticket and coming back.
 */
export function TicketListView(props: Props) {
  return (
    <Suspense>
      <TicketList {...props} />
    </Suspense>
  );
}

function TicketList({ basePath, canCreate, staffFilter }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [tickets, setTickets] = useState<OfficeTicket[] | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [fieldStaff, setFieldStaff] = useState<StaffRow[]>([]);
  const [status, setStatus] = useState<StatusFilter>(() => {
    const s = params.get("status") as StatusFilter | null;
    return s && STATUS_KEYS.includes(s) ? s : "active";
  });
  const [type, setType] = useState<TicketType | "">(() => {
    const t = params.get("type") as TicketType | null;
    return t && TYPE_KEYS.includes(t) ? t : "";
  });
  const [areaId, setAreaId] = useState(() => params.get("area") ?? "");
  const [staffId, setStaffId] = useState(() => (staffFilter ? (params.get("staff") ?? "") : ""));
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setTickets(await listTickets());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    getAreas().then(setAreas);
    if (staffFilter) {
      // Deactivated staff stay in the list so their past tickets can be found.
      listStaff().then((all) => setFieldStaff(all.filter((s) => s.role === "field_staff")));
    }
  }, [load, staffFilter]);

  // Keep the filters in the address without adding browser history entries.
  useEffect(() => {
    const next = new URLSearchParams();
    if (status !== "active") next.set("status", status);
    if (type) next.set("type", type);
    if (areaId) next.set("area", areaId);
    if (staffId) next.set("staff", staffId);
    const qs = next.toString();
    if (qs !== params.toString()) router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }, [status, type, areaId, staffId, params, router]);

  // Tickets matching everything except the status chip, so each chip's count
  // reflects the chosen type, area, staff and search.
  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    return (tickets ?? []).filter((t) => {
      if (type && t.type !== type) return false;
      if (areaId && t.customer.areaId !== areaId) return false;
      if (staffId && t.assignedTo !== staffId) return false;
      if (!q) return true;
      return (
        t.customer.name.toLowerCase().includes(q) ||
        t.ticketNo.toLowerCase().includes(q) ||
        (qd.length >= 3 && (t.customer.customerId.includes(qd) || t.customer.phone.includes(qd)))
      );
    });
  }, [tickets, type, areaId, staffId, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of matching) c[t.status] = (c[t.status] ?? 0) + 1;
    c.active = ACTIVE.reduce((n, s) => n + (c[s] ?? 0), 0);
    c.all = matching.length;
    return c;
  }, [matching]);

  const filtered = useMemo(
    () =>
      matching.filter((t) =>
        status === "active" ? ACTIVE.includes(t.status) : status === "all" || t.status === status,
      ),
    [matching, status],
  );

  const anyFilter = Boolean(type || areaId || staffId || query.trim());
  const clearFilters = () => {
    setType("");
    setAreaId("");
    setStaffId("");
    setQuery("");
  };

  const selectCls =
    "h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[15px] outline-none focus:border-primary lg:w-40 lg:flex-none";

  return (
    <>
      <PageHeader
        title="Tickets"
        wide
        subtitle={new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}
        right={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="grid size-11 place-items-center rounded-full text-muted active:bg-surface"
              aria-label="Refresh tickets"
            >
              <RotateCw className={`size-5 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            {canCreate && (
              <Link
                href={`${basePath}/new`}
                className="hidden h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-ink lg:inline-flex"
              >
                <Plus className="size-5" /> New ticket
              </Link>
            )}
          </div>
        }
      />

      <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
        <div className="flex flex-col gap-2 lg:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search tickets</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Landline ID, name, phone or ticket no."
              className="h-11 w-full rounded-xl border border-line bg-surface pl-11 pr-3 outline-none focus:border-primary"
            />
          </label>
          {/* Phone: type and area side by side, staff on its own row so names fit. */}
          <div className="grid grid-cols-2 gap-2 lg:flex">
            <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as TicketType | "")} className={selectCls}>
              <option value="">All types</option>
              {TYPE_KEYS.map((k) => (
                <option key={k} value={k}>
                  {typeLabel[k]}
                </option>
              ))}
            </select>
            <select aria-label="Area" value={areaId} onChange={(e) => setAreaId(e.target.value)} className={selectCls}>
              <option value="">All areas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {staffFilter && (
              <select aria-label="Staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} className={`${selectCls} col-span-2`}>
                <option value="">All staff</option>
                {fieldStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                    {s.isActive ? "" : " (deactivated)"}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0" role="tablist">
          {STATUS_FILTERS.map((f) => {
            const active = status === f.key;
            return (
              <button
                key={f.key}
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(f.key)}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  active ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface text-muted"
                }`}
              >
                {f.label}
                {tickets && (
                  <span className={`tabular-nums ${active ? "opacity-80" : ""} ${f.key === "open" && counts.open ? "text-amber" : ""}`}>
                    {counts[f.key] ?? 0}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {!tickets ? (
            <SkeletonList />
          ) : filtered.length === 0 ? (
            <div>
              <EmptyState
                icon={<ClipboardList className="size-8" />}
                title="No tickets match"
                body={
                  canCreate
                    ? "Try a different status or clear the filters. New calls go under New ticket."
                    : "Try a different status or clear the filters."
                }
              />
              {anyFilter && (
                <div className="-mt-10 flex justify-center pb-10">
                  <button type="button" onClick={clearFilters} className="min-h-11 px-4 font-semibold text-primary">
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Phone: cards */}
              <div className="grid gap-3 lg:hidden">
                {filtered.map((t) => (
                  <TicketListCard key={t.id} ticket={t} href={`${basePath}/${t.id}`} />
                ))}
              </div>

              {/* Desktop: table */}
              <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface lg:block">
                <table className="w-full text-left text-[15px]">
                  <thead className="border-b border-line text-sm text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Ticket</th>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Visit date</th>
                      <th className="px-4 py-3 font-medium">Area</th>
                      <th className="px-4 py-3 font-medium">Assigned to</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => router.push(`${basePath}/${t.id}`)}
                        className="cursor-pointer hover:bg-surface-2"
                      >
                        <td className="px-4 py-3">
                          <Link href={`${basePath}/${t.id}`} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                            <TicketTypeIcon type={t.type} />
                            <span>
                              <span className="block font-semibold">{t.ticketNo}</span>
                              <span className="block text-sm text-muted">
                                {t.issueType?.name ?? typeLabel[t.type]}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span className="block font-medium">{t.customer.name}</span>
                          <span className="block font-mono text-sm tabular-nums text-muted">
                            {formatLandline(t.customer.customerId)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {t.status === "open" || t.status === "assigned" ? (
                            <VisitDateLine ticket={t} className="font-normal" />
                          ) : (
                            <span className="text-muted">–</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted">{t.area?.name}</td>
                        <td className="px-4 py-3">
                          {t.assignee?.fullName ?? <span className="text-muted">Not assigned</span>}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={t.status} view="office" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-muted">
                          {timeAgo(t.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function TicketListCard({ ticket: t, href }: { ticket: OfficeTicket; href: string }) {
  return (
    <Link
      href={href}
      className={`flex gap-3 rounded-2xl border bg-surface p-4 active:bg-surface-2 ${
        t.status === "open" ? "border-amber/60" : "border-line"
      }`}
    >
      <TicketTypeIcon type={t.type} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-muted">
              {t.ticketNo}, {t.issueType?.name ?? typeLabel[t.type]}
            </p>
            <p className="mt-0.5 truncate text-[17px] font-semibold">{t.customer.name}</p>
          </div>
          <ChevronRight className="mt-3 size-5 shrink-0 text-muted/60" />
        </div>
        <p className="mt-0.5 font-mono text-sm tabular-nums text-ink/80">{formatLandline(t.customer.customerId)}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-1">
            <MapPin className="size-4" /> {t.area?.name}
          </span>
          <span className="flex items-center gap-1">
            <UserRound className="size-4" /> {t.assignee?.fullName ?? "Not assigned"}
          </span>
        </div>
        {(t.status === "open" || t.status === "assigned") && <VisitDateLine ticket={t} className="mt-2" />}
        <div className="mt-3 flex items-center gap-2">
          <StatusBadge status={t.status} view="office" />
          <span className="text-xs text-muted">{timeAgo(t.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}
