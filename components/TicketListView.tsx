"use client";

import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, ClipboardList, MapPin, Plus, RotateCw, Search, UserRound } from "lucide-react";
import { getAreas, listTickets, listTicketsByIds, type OfficeTicket } from "@/lib/data/office";
import { useJobsLive } from "@/lib/useJobsLive";
import { listStaff, type StaffRow } from "@/lib/data/admin";
import { dateKeyFromToday, planLabel, ticketContact, timeAgo } from "@/lib/format";
import type { Area, TicketStatus, TicketType } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { EnquiryStatusBadge, StatusBadge } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { BsnlRefresh, BsnlTag } from "@/components/Bsnl";
import { EmptyState, SkeletonList } from "@/components/ui";
import { FollowUpLine, VisitDateLine } from "@/components/VisitDateLine";

const TABS: { type: TicketType; label: string }[] = [
  { type: "complaint", label: "Complaints" },
  { type: "installation", label: "Installations" },
  { type: "enquiry", label: "Enquiries" },
  { type: "provision", label: "Provision" },
];

/**
 * Which tab a job is listed under. Provision lists every order from BSNL's
 * Provision list, so a BSNL new connection shows in Installations and Provision.
 */
const inTab = (t: OfficeTicket, tab: TicketType) =>
  tab === "provision" ? t.type === "provision" || t.bsnl?.kind === "provision" : t.type === tab;

type JobFilter = "active" | TicketStatus | "all";
type EnquiryFilter = "due" | "upcoming" | "closed" | "converted" | "all";
type Filter = JobFilter | EnquiryFilter;

const JOB_FILTERS: { key: JobFilter; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "open", label: "Unassigned" },
  { key: "assigned", label: "Assigned" },
  { key: "in_progress", label: "Onsite" },
  { key: "revisit", label: "Revisit" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const ENQUIRY_FILTERS: { key: EnquiryFilter; label: string }[] = [
  { key: "due", label: "Due" },
  { key: "upcoming", label: "Upcoming" },
  { key: "closed", label: "Closed" },
  { key: "converted", label: "Converted" },
  { key: "all", label: "All" },
];

const ACTIVE: TicketStatus[] = ["open", "assigned", "in_progress", "revisit"];

/** Which filter chip a ticket falls under. */
function matchesFilter(t: OfficeTicket, f: Filter, today: string): boolean {
  if (f === "all") return true;
  if (t.type === "enquiry") {
    switch (f) {
      case "due":
        return t.status === "open" && (!t.followUpDate || t.followUpDate <= today);
      case "upcoming":
        return t.status === "open" && !!t.followUpDate && t.followUpDate > today;
      case "converted":
        return !!t.convertedTo;
      case "closed":
        return t.status !== "open" && !t.convertedTo;
      default:
        return false;
    }
  }
  if (f === "active") return ACTIVE.includes(t.status);
  return t.status === f;
}

interface Props {
  /** Where ticket links go, for example the office or admin tickets path. */
  basePath: string;
  /** Show the New button (office staff). */
  canCreate?: boolean;
  /** Show the filter by field staff (admin). */
  staffFilter?: boolean;
  /** Shown above the tabs, such as the office staff day bar. */
  top?: React.ReactNode;
  /** Show Refresh from BSNL (office staff and admins). */
  bsnlSync?: boolean;
}

type Source = "" | "bsnl" | "netdesk";

/**
 * Jobs: complaints, installations and enquiries, each in its own tab with
 * search, status chips and area (and optionally staff) filters. Used by
 * office staff and admins. Filters are kept in the address.
 */
export function TicketListView(props: Props) {
  return (
    <Suspense>
      <TicketList {...props} />
    </Suspense>
  );
}

function TicketList({ basePath, canCreate, staffFilter, top, bsnlSync }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const today = dateKeyFromToday(0);
  const [tickets, setTickets] = useState<OfficeTicket[] | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [fieldStaff, setFieldStaff] = useState<StaffRow[]>([]);
  const [type, setType] = useState<TicketType>(() => {
    const t = params.get("type") as TicketType | null;
    return t && TABS.some((x) => x.type === t) ? t : "complaint";
  });
  // On phones the tabs scroll sideways: keep the chosen tab in view.
  useEffect(() => {
    document.getElementById(`job-tab-${type}`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [type]);

  // The Source filter (BSNL / NetDesk) is for tabs that mix both.
  const showSource = type !== "enquiry" && type !== "provision";
  const filters = type === "enquiry" ? ENQUIRY_FILTERS : JOB_FILTERS;
  const defaultFilter: Filter = type === "enquiry" ? "due" : "active";
  const [filter, setFilter] = useState<Filter>(() => {
    const s = params.get("status") as Filter | null;
    return s && filters.some((f) => f.key === s) ? s : defaultFilter;
  });
  const [areaId, setAreaId] = useState(() => params.get("area") ?? "");
  const [staffId, setStaffId] = useState(() => (staffFilter ? (params.get("staff") ?? "") : ""));
  const [source, setSource] = useState<Source>(() => {
    const s = params.get("source");
    return s === "bsnl" || s === "netdesk" ? s : "";
  });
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

  // Live updates: changed jobs are fetched and merged in; null means reload all.
  const onJobsChanged = useCallback(
    async (ids: string[] | null) => {
      if (!ids) {
        setTickets(await listTickets());
        return;
      }
      const fresh = await listTicketsByIds(ids);
      setTickets((prev) => {
        if (!prev) return prev;
        const byId = new Map(fresh.map((t) => [t.id, t]));
        const kept = prev.filter((t) => !ids.includes(t.id) || byId.has(t.id)).map((t) => byId.get(t.id) ?? t);
        const added = fresh.filter((t) => !prev.some((p) => p.id === t.id));
        return [...added, ...kept].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      });
    },
    [],
  );
  useJobsLive(onJobsChanged);

  useEffect(() => {
    load();
    getAreas().then(setAreas);
    if (staffFilter) {
      // Deactivated staff stay in the list so their past jobs can be found.
      listStaff().then((all) => setFieldStaff(all.filter((s) => s.role === "field_staff")));
    }
  }, [load, staffFilter]);

  // Keep the filters in the address without adding browser history entries.
  useEffect(() => {
    const next = new URLSearchParams();
    if (type !== "complaint") next.set("type", type);
    if (filter !== defaultFilter) next.set("status", filter);
    if (areaId) next.set("area", areaId);
    if (staffId && type !== "enquiry") next.set("staff", staffId);
    if (source && type !== "enquiry") next.set("source", source);
    const qs = next.toString();
    if (qs !== params.toString()) router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }, [type, filter, defaultFilter, areaId, staffId, source, params, router]);

  const switchType = (t: TicketType) => {
    setType(t);
    setFilter(t === "enquiry" ? "due" : "active");
  };

  // Tickets of this type matching everything except the status chip, so each
  // chip's count reflects the chosen area, staff and search.
  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    return (tickets ?? []).filter((t) => {
      if (!inTab(t, type)) return false;
      const c = ticketContact(t);
      if (areaId && c.areaId !== areaId) return false;
      if (staffId && type !== "enquiry" && t.assignedTo !== staffId) return false;
      if (source && showSource && (source === "bsnl") !== Boolean(t.bsnl)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        t.ticketNo.toLowerCase().includes(q) ||
        (t.bsnl?.orderNo.toLowerCase().includes(q) ?? false) ||
        (qd.length >= 3 && ((c.landlineId ?? "").includes(qd) || c.phone.includes(qd)))
      );
    });
  }, [tickets, type, areaId, staffId, source, showSource, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of filters) c[f.key] = matching.filter((t) => matchesFilter(t, f.key, today)).length;
    return c;
  }, [matching, filters, today]);

  // Tab badges: work waiting for the office in each type.
  const tabCounts = useMemo(() => {
    const all = tickets ?? [];
    return {
      complaint: all.filter((t) => t.type === "complaint" && ACTIVE.includes(t.status)).length,
      installation: all.filter((t) => t.type === "installation" && ACTIVE.includes(t.status)).length,
      enquiry: all.filter((t) => t.type === "enquiry" && matchesFilter(t, "due", today)).length,
      provision: all.filter((t) => inTab(t, "provision") && ACTIVE.includes(t.status)).length,
    };
  }, [tickets, today]);

  const filtered = useMemo(() => {
    const list = matching.filter((t) => matchesFilter(t, filter, today));
    // Open enquiries: earliest follow-up first.
    if (type === "enquiry" && (filter === "due" || filter === "upcoming")) {
      return [...list].sort((a, b) => (a.followUpDate ?? "").localeCompare(b.followUpDate ?? ""));
    }
    return list;
  }, [matching, filter, type, today]);

  const anyFilter = Boolean(areaId || staffId || source || query.trim());
  const clearFilters = () => {
    setAreaId("");
    setStaffId("");
    setSource("");
    setQuery("");
  };

  const selectCls =
    "h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[15px] outline-none focus:border-primary lg:w-44 lg:flex-none";
  const isEnquiry = type === "enquiry";
  const showStaff = staffFilter && !isEnquiry;

  return (
    <>
      <PageHeader
        title="Jobs"
        wide
        subtitle={new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}
        right={
          <div className="flex items-center gap-2">
            {bsnlSync && <BsnlRefresh jobsPath={basePath} onDone={load} />}
            <button
              type="button"
              onClick={load}
              className="grid size-11 place-items-center rounded-full text-muted active:bg-surface"
              aria-label="Refresh"
            >
              <RotateCw className={`size-5 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            {canCreate && (
              <Link
                href={`${basePath}/new?type=${type === "provision" ? "complaint" : type}`}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-ink"
              >
                <Plus className="size-5" /> New
              </Link>
            )}
          </div>
        }
      />

      <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
        {top && <div className="mb-4 lg:max-w-xl">{top}</div>}
        <div
          className="flex gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1 [scrollbar-width:none] lg:grid lg:max-w-2xl lg:grid-cols-4"
          role="tablist"
          aria-label="Job type"
        >
          {TABS.map((t) => (
            <button
              key={t.type}
              id={`job-tab-${t.type}`}
              role="tab"
              aria-selected={type === t.type}
              onClick={() => switchType(t.type)}
              className={`flex min-h-10 shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold lg:px-1 lg:text-[15px] ${
                type === t.type ? "bg-surface text-ink shadow-sm" : "text-muted"
              }`}
            >
              {t.label}
              {tickets && tabCounts[t.type] > 0 && (
                <span
                  className={`min-w-5 rounded-full px-1.5 text-xs leading-5 tabular-nums ${
                    t.type === "enquiry" ? "bg-amber text-white dark:text-[#2a1d00]" : "bg-line text-ink"
                  }`}
                >
                  {tabCounts[t.type]}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-col gap-2 lg:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Landline ID, name, phone or job number"
              className="h-11 w-full rounded-xl border border-line bg-surface pl-11 pr-3 outline-none focus:border-primary"
            />
          </label>
          <div className="flex gap-2">
            <select aria-label="Area" value={areaId} onChange={(e) => setAreaId(e.target.value)} className={selectCls}>
              <option value="">All areas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {showStaff && (
              <select aria-label="Staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} className={selectCls}>
                <option value="">All staff</option>
                {fieldStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                    {s.isActive ? "" : " (deactivated)"}
                  </option>
                ))}
              </select>
            )}
            {showSource && (
              <select
                aria-label="Source"
                value={source}
                onChange={(e) => setSource(e.target.value as Source)}
                className={selectCls}
              >
                <option value="">All jobs</option>
                <option value="bsnl">BSNL</option>
                <option value="netdesk">{APP_NAME}</option>
              </select>
            )}
          </div>
        </div>

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0" role="tablist" aria-label="Status">
          {filters.map((f) => {
            const active = filter === f.key;
            const warn = (f.key === "open" || f.key === "revisit" || f.key === "due") && counts[f.key] > 0;
            return (
              <button
                key={f.key}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.key)}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  active ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface text-muted"
                }`}
              >
                {f.label}
                {tickets && (
                  <span className={`tabular-nums ${active ? "opacity-80" : ""} ${warn && !active ? "text-amber" : ""}`}>
                    {counts[f.key] ?? 0}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 pb-6">
          {!tickets ? (
            <SkeletonList />
          ) : filtered.length === 0 ? (
            <div>
              <EmptyState
                icon={<ClipboardList className="size-8" />}
                title={`No ${TABS.find((t) => t.type === type)!.label.toLowerCase()} here`}
                body={anyFilter ? "Try a different status or filter." : undefined}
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
              <div className="grid grid-cols-1 gap-3 lg:hidden">
                {filtered.map((t) => (
                  <TicketListCard key={t.id} ticket={t} href={`${basePath}/${t.id}`} />
                ))}
              </div>

              {/* Desktop: table */}
              <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface lg:block">
                <table className="w-full text-left text-[15px]">
                  <thead className="border-b border-line text-sm text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">{isEnquiry ? "Enquiry" : "Job"}</th>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">{isEnquiry ? "Follow up" : "Visit date"}</th>
                      <th className="px-4 py-3 font-medium">Area</th>
                      {!isEnquiry && <th className="px-4 py-3 font-medium">Assigned to</th>}
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((t) => (
                      <tr key={t.id} onClick={() => router.push(`${basePath}/${t.id}`)} className="cursor-pointer hover:bg-surface-2">
                        <td className="px-4 py-3">
                          <Link href={`${basePath}/${t.id}`} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                            <TicketTypeIcon type={t.type} />
                            <span>
                              <span className="flex items-center gap-2 font-semibold">
                                {t.ticketNo}
                                {t.bsnl && <BsnlTag bsnl={t.bsnl} />}
                              </span>
                              <span className="block max-w-56 truncate text-sm text-muted">{subtitle(t)}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span className="block font-medium">{ticketContact(t).name}</span>
                          <span className="block font-mono text-sm tabular-nums text-muted">{ticketContact(t).subline}</span>
                        </td>
                        <td className="px-4 py-3">
                          {isEnquiry ? (
                            t.status === "open" ? (
                              <FollowUpLine ticket={t} className="font-normal" />
                            ) : (
                              <span className="text-muted">–</span>
                            )
                          ) : t.status === "open" || t.status === "assigned" || t.status === "revisit" ? (
                            <VisitDateLine ticket={t} className="font-normal" />
                          ) : (
                            <span className="text-muted">–</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted">{t.area?.name}</td>
                        {!isEnquiry && (
                          <td className="px-4 py-3">{t.assignee?.fullName ?? <span className="text-muted">Not assigned</span>}</td>
                        )}
                        <td className="px-4 py-3">
                          {isEnquiry ? <EnquiryStatusBadge ticket={t} /> : <StatusBadge status={t.status} view="office" />}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-muted">{timeAgo(t.createdAt)}</td>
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

/** Second line under the job number: complaint type, plan or what was asked. */
const subtitle = (t: OfficeTicket) => t.issueType?.name ?? (t.plan ? planLabel(t.plan) : t.description);

function TicketListCard({ ticket: t, href }: { ticket: OfficeTicket; href: string }) {
  const isEnquiry = t.type === "enquiry";
  const attention = isEnquiry ? t.status === "open" && !!t.followUpDate && t.followUpDate <= dateKeyFromToday(0) : t.status === "open";
  return (
    <Link
      href={href}
      className={`flex min-w-0 gap-3 rounded-2xl border bg-surface p-4 active:bg-surface-2 ${attention ? "border-amber/60" : "border-line"}`}
    >
      <TicketTypeIcon type={t.type} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-muted">
              {t.ticketNo}, {subtitle(t)}
            </p>
            <p className="mt-0.5 truncate text-[17px] font-semibold">{ticketContact(t).name}</p>
          </div>
          <ChevronRight className="mt-3 size-5 shrink-0 text-muted/60" />
        </div>
        <p className="mt-0.5 font-mono text-sm tabular-nums text-ink/80">{ticketContact(t).subline}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {t.area && (
            <span className="flex items-center gap-1">
              <MapPin className="size-4" /> {t.area.name}
            </span>
          )}
          {!isEnquiry && (
            <span className="flex items-center gap-1">
              <UserRound className="size-4" /> {t.assignee?.fullName ?? "Not assigned"}
            </span>
          )}
        </div>
        {isEnquiry ? (
          <FollowUpLine ticket={t} className="mt-2" />
        ) : (
          (t.status === "open" || t.status === "assigned" || t.status === "revisit") && (
            <VisitDateLine ticket={t} className="mt-2" />
          )
        )}
        <div className="mt-3 flex items-center gap-2">
          {isEnquiry ? <EnquiryStatusBadge ticket={t} /> : <StatusBadge status={t.status} view="office" />}
          {t.bsnl && <BsnlTag bsnl={t.bsnl} />}
          <span className="text-xs text-muted">{timeAgo(t.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}
