"use client";

import type { StaffSection } from "@/components/staff/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, MapPin, Search, UserPlus, Users } from "lucide-react";
import { listStaff, type StaffRow } from "@/lib/data/admin";
import { roleLabel } from "@/lib/format";
import type { Role } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, SkeletonList } from "@/components/ui";
import { Avatar } from "@/components/Avatar";
import { AttendanceChip } from "@/components/StaffAttendance";

type Filter = "all" | Role | "inactive";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "field_staff", label: "Field staff" },
  { key: "office_staff", label: "Office staff" },
  { key: "admin", label: "Admins" },
  { key: "inactive", label: "Deactivated" },
];

export function StaffListScreen({ section }: { section: StaffSection }) {
  const base = `/${section}/staff`;
  // Office staff manage field staff only.
  const office = section === "office";
  const router = useRouter();
  const [staff, setStaff] = useState<StaffRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    listStaff().then((all) => setStaff(office ? all.filter((s) => s.role === "field_staff") : all));
  }, [office]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0, inactive: 0 };
    for (const s of staff ?? []) {
      if (!s.isActive) c.inactive++;
      else {
        c.all++;
        c[s.role] = (c[s.role] ?? 0) + 1;
      }
    }
    return c;
  }, [staff]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (staff ?? []).filter((s) => {
      if (filter === "inactive" ? s.isActive : !s.isActive) return false;
      if (filter !== "all" && filter !== "inactive" && s.role !== filter) return false;
      return !q || s.fullName.toLowerCase().includes(q) || (s.email ?? "").includes(q) || s.phone.includes(q);
    });
  }, [staff, filter, query]);

  return (
    <>
      <PageHeader
        title={office ? "Field staff" : "Staff"}
        subtitle={staff ? `${counts.all} active` : undefined}
        wide
        right={
          <Link
            href={`${base}/new`}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-ink"
          >
            <UserPlus className="size-5" /> <span>Add staff</span>
          </Link>
        }
      />

      <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
        <label className="relative block lg:max-w-md">
          <span className="sr-only">Search staff</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, mobile number or email"
            className="h-11 w-full rounded-xl border border-line bg-surface pl-11 pr-3 outline-none focus:border-primary"
          />
        </label>

        <div
          className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0"
          role="tablist"
        >
          {FILTERS.filter((f) => !office || f.key === "all" || f.key === "inactive").map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold ${
                filter === f.key ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface text-muted"
              }`}
            >
              {f.label}
              {staff && <span className="tabular-nums opacity-80">{counts[f.key] ?? 0}</span>}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {!staff ? (
            <SkeletonList count={4} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="size-8" />}
              title={filter === "inactive" ? "No deactivated staff" : "No staff match"}
              body={filter === "inactive" ? undefined : "Try another filter or clear the search."}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 lg:hidden">
                {filtered.map((s) => (
                  <Link
                    key={s.id}
                    href={`${base}/${s.id}`}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-surface-2"
                  >
                    <Avatar name={s.fullName} muted={!s.isActive} />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[17px] font-semibold ${s.isActive ? "" : "text-muted"}`}>
                        {s.fullName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
                        <span>{roleLabel[s.role]}</span>
                        {s.areaName && (
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5" />
                            {s.areaName}
                          </span>
                        )}
                      </p>
                      {s.role !== "admin" && s.isActive && (
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                          {!office && <AttendanceChip attendance={s.attendance} />}
                          {s.role === "field_staff" &&
                            (s.openTickets === 1 ? "1 open job" : `${s.openTickets} open jobs`)}
                        </p>
                      )}
                    </div>
                    {!s.isActive && <InactiveBadge />}
                    <ChevronRight className="size-5 shrink-0 text-muted/60" />
                  </Link>
                ))}
              </div>

              <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface lg:block">
                <table className="w-full text-left text-[15px]">
                  <thead className="border-b border-line text-sm text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Area</th>
                      <th className="px-4 py-3 font-medium">Mobile</th>
                      {!office && <th className="px-4 py-3 font-medium">Today</th>}
                      <th className="px-4 py-3 text-right font-medium">Open jobs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => router.push(`${base}/${s.id}`)}
                        className="cursor-pointer hover:bg-surface-2"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`${base}/${s.id}`}
                            className="flex items-center gap-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Avatar name={s.fullName} muted={!s.isActive} small />
                            <span className={`font-semibold ${s.isActive ? "" : "text-muted"}`}>{s.fullName}</span>
                            {!s.isActive && <InactiveBadge />}
                          </Link>
                        </td>
                        <td className="px-4 py-3">{roleLabel[s.role]}</td>
                        <td className="px-4 py-3 text-muted">{s.areaName ?? "–"}</td>
                        <td className="px-4 py-3 tabular-nums">{s.phone}</td>
                        {!office && (
                          <td className="px-4 py-3">
                            {s.role !== "admin" && s.isActive ? (
                              <AttendanceChip attendance={s.attendance} />
                            ) : (
                              <span className="text-muted">–</span>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right tabular-nums">
                          {s.role === "field_staff" ? s.openTickets : <span className="text-muted">–</span>}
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

function InactiveBadge() {
  return (
    <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">Deactivated</span>
  );
}
