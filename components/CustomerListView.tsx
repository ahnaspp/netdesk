"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ChevronRight, MapPin, MapPinned, MapPinOff, Phone, Search, UserPlus, Users } from "lucide-react";
import { getAreas, listCustomers, type CustomerRow } from "@/lib/data/office";
import { addressLine, byPlanName, customerName, formatOpticalPower, landlineText, planLabel, rupees } from "@/lib/format";
import type { Area } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, SkeletonList } from "@/components/ui";

type LocationFilter = "" | "saved" | "missing";

/** Area and plan filter value for customers with none. */
const NO_AREA = "none";
const NO_PLAN = "none";


/** How many customers to show before "Show more", so long lists stay quick. */
const PAGE = 50;

/**
 * All customers with search and filters, for office staff and admins.
 * Filters are kept in the address, like the Tickets screen.
 */
export function CustomerListView(props: { basePath: string }) {
  return (
    <Suspense>
      <CustomerList {...props} />
    </Suspense>
  );
}

function CustomerList({ basePath }: { basePath: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [customers, setCustomers] = useState<CustomerRow[] | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [query, setQuery] = useState("");
  const [areaId, setAreaId] = useState(() => params.get("area") ?? "");
  const [planId, setPlanId] = useState(() => params.get("plan") ?? "");
  const [location, setLocation] = useState<LocationFilter>(() => {
    const l = params.get("location");
    return l === "saved" || l === "missing" ? l : "";
  });
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    listCustomers().then(setCustomers);
    getAreas().then(setAreas);
  }, []);

  useEffect(() => {
    const next = new URLSearchParams();
    if (areaId) next.set("area", areaId);
    if (planId) next.set("plan", planId);
    if (location) next.set("location", location);
    const qs = next.toString();
    if (qs !== params.toString()) router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }, [areaId, planId, location, params, router]);

  useEffect(() => setShown(PAGE), [query, areaId, planId, location]);

  // Plans that customers have, from the list itself.
  const plans = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; cost: number | null }>();
    for (const c of customers ?? []) if (c.planId && c.planName) byId.set(c.planId, { id: c.planId, name: c.planName, cost: c.planCost });
    return [...byId.values()].sort(byPlanName);
  }, [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    return (customers ?? []).filter((c) => {
      if (areaId === NO_AREA ? c.areaId : areaId && c.areaId !== areaId) return false;
      if (planId === NO_PLAN ? c.planId : planId && c.planId !== planId) return false;
      if (location === "saved" && !c.location) return false;
      if (location === "missing" && c.location) return false;
      if (!q) return true;
      return (
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.address ?? "").toLowerCase().includes(q) ||
        (qd.length >= 3 && ((c.landlineId ?? "").includes(qd) || c.phone.includes(qd)))
      );
    });
  }, [customers, query, areaId, planId, location]);

  const visible = filtered.slice(0, shown);
  const selectCls =
    "h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-2 text-sm outline-none focus:border-primary lg:w-40 lg:flex-none lg:px-3 lg:text-[15px]";

  return (
    <>
      <PageHeader
        title="Customers"
        wide
        right={
          <Link
            href={`${basePath}/new`}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-ink"
          >
            <UserPlus className="size-5" /> Add customer
          </Link>
        }
      />

      <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
        <div className="flex flex-col gap-2 lg:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search customers</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Landline ID, name, mobile or address"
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
              <option value={NO_AREA}>No area</option>
            </select>
            <select aria-label="Plan" value={planId} onChange={(e) => setPlanId(e.target.value)} className={selectCls}>
              <option value="">All plans</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {planLabel(p)}
                </option>
              ))}
              <option value={NO_PLAN}>No plan</option>
            </select>
            <select
              aria-label="Map location"
              value={location}
              onChange={(e) => setLocation(e.target.value as LocationFilter)}
              className={selectCls}
            >
              <option value="">Location</option>
              <option value="saved">Location saved</option>
              <option value="missing">No location</option>
            </select>
          </div>
        </div>

        <div className="mt-4 pb-6">
          {!customers ? (
            <SkeletonList />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="size-8" />}
              title={customers.length === 0 ? "No customers yet" : "No customers match"}
              body={customers.length === 0 ? undefined : "Try a different search or clear the filters."}
            />
          ) : (
            <>
              <p className="mb-2 px-1 text-sm text-muted">
                {filtered.length === customers.length
                  ? `${filtered.length} customers`
                  : `${filtered.length} of ${customers.length} customers`}
              </p>

              {/* Phone: cards */}
              <div className="grid grid-cols-1 gap-3 lg:hidden">
                {visible.map((c) => (
                  <Link
                    key={c.id}
                    href={`${basePath}/${c.id}`}
                    className="flex min-w-0 gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-surface-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[17px] font-semibold">{customerName(c.name)}</p>
                          <p className="font-mono text-sm tabular-nums text-ink/80">{landlineText(c)}</p>
                        </div>
                        <ChevronRight className="mt-1 size-5 shrink-0 text-muted/60" />
                      </div>
                      <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
                        <MapPin className="mt-0.5 size-4 shrink-0" />
                        <span className="line-clamp-2">
                          {addressLine(c.address, c.areaName)}
                        </span>
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        {c.phone && (
                          <span className="flex items-center gap-1.5 text-muted">
                            <Phone className="size-4" /> {c.phone}
                          </span>
                        )}
                        <LocationBadge saved={Boolean(c.location)} />
                        {c.planName && (
                          <span className="min-w-0 max-w-full truncate text-muted">{planLabel({ name: c.planName, cost: c.planCost })}</span>
                        )}
                        {c.opticalPower !== null && (
                          <span className="tabular-nums text-muted">{formatOpticalPower(c.opticalPower)}</span>
                        )}
                        {c.openTickets > 0 && (
                          <span className="font-semibold text-primary">{c.openTickets} open</span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Desktop: table */}
              <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface lg:block">
                <table className="w-full table-fixed text-left text-[15px]">
                  <colgroup>
                    <col className="w-[20%]" />
                    <col className="w-[11%]" />
                    <col className="w-[19%]" />
                    <col className="w-[13%]" />
                    <col className="w-[21%]" />
                    <col className="w-[7%]" />
                    <col className="w-[4%]" />
                    <col className="w-[5%]" />
                  </colgroup>
                  <thead className="border-b border-line text-sm text-muted">
                    <tr>
                      <th className="px-3 py-3 font-medium">Customer</th>
                      <th className="px-3 py-3 font-medium">Mobile</th>
                      <th className="px-3 py-3 font-medium">Address</th>
                      <th className="px-3 py-3 font-medium">Area</th>
                      <th className="px-3 py-3 font-medium">Plan</th>
                      <th className="px-3 py-3 text-right font-medium" title="Optical power (dBm)">
                        Power
                      </th>
                      <th className="px-1 py-3 text-center font-medium">
                        <MapPin className="mx-auto size-4" aria-label="Map location" />
                      </th>
                      <th className="px-3 py-3 text-right font-medium" title="Open jobs">
                        Open
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visible.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => router.push(`${basePath}/${c.id}`)}
                        className="cursor-pointer hover:bg-surface-2"
                      >
                        <td className="px-3 py-3">
                          <Link href={`${basePath}/${c.id}`} onClick={(e) => e.stopPropagation()} className="block">
                            <span className="block truncate font-semibold" title={customerName(c.name)}>
                              {customerName(c.name)}
                            </span>
                            <span className="block font-mono text-sm tabular-nums text-muted">
                              {landlineText(c)}
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-3 tabular-nums">{c.phone || <span className="text-muted">–</span>}</td>
                        <td className="px-3 py-3 text-muted">
                          <span className="line-clamp-2">{addressLine(c.address)}</span>
                        </td>
                        <td className="truncate px-3 py-3 text-muted">{c.areaName || "–"}</td>
                        <td className="px-3 py-3">
                          {c.planName ? (
                            <>
                              <span className="block truncate" title={c.planName}>
                                {c.planName}
                              </span>
                              <span className="block text-sm tabular-nums text-muted">
                                {c.planCost != null ? rupees(c.planCost) : "Price not set"}
                              </span>
                            </>
                          ) : (
                            <span className="text-muted">No plan</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                          {c.opticalPower !== null ? (
                            formatOpticalPower(c.opticalPower).replace(" dBm", "")
                          ) : (
                            <span className="text-muted">–</span>
                          )}
                        </td>
                        <td className="px-1 py-3 text-center">
                          {c.location ? (
                            <MapPinned className="mx-auto size-[18px] text-green" aria-label="Location saved" />
                          ) : (
                            <MapPinOff className="mx-auto size-[18px] text-muted/70" aria-label="No location" />
                          )}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {c.openTickets || <span className="text-muted">–</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filtered.length > shown && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShown((n) => n + PAGE)}
                    className="min-h-11 rounded-xl border border-line bg-surface px-5 font-semibold text-primary"
                  >
                    Show more ({filtered.length - shown} left)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

export function LocationBadge({ saved }: { saved: boolean }) {
  return saved ? (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-green">
      <MapPinned className="size-4" /> Location saved
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm text-muted">
      <MapPinOff className="size-4" /> No location
    </span>
  );
}
