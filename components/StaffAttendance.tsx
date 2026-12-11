"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarCheck, Map as MapIcon, MapPin } from "lucide-react";
import { listAttendance, markOffline, type AttendanceRow, type DayEvent, type StaffRow } from "@/lib/data/admin";
import { dateKeyFromToday, formatDateTime, formatTime, formatVisitDate } from "@/lib/format";
import { mapsLink } from "@/lib/geo";
import { BottomSheet } from "@/components/BottomSheet";
import { FullSheet } from "@/components/FullSheet";
import type { RoutePoint } from "@/components/RouteMap";

const RouteMap = dynamic(() => import("@/components/RouteMap").then((m) => m.RouteMap), {
  ssr: false,
  loading: () => <div className="h-[55vh] w-full animate-pulse rounded-xl bg-surface-2" />,
});
import { Button, EmptyState, ErrorNote, SkeletonList } from "@/components/ui";

/** Small status chip for a field staff member's attendance today. */
export function AttendanceChip({ attendance }: { attendance: StaffRow["attendance"] }) {
  if (!attendance) return null;
  const { status, onlineAt } = attendance;
  const [label, cls] =
    status === "online"
      ? [`Online since ${formatTime(onlineAt!)}`, "bg-green-soft text-green"]
      : status === "forgot"
        ? ["Didn't go offline", "bg-red-soft text-red"]
        : status === "ended"
          ? ["Day ended", "bg-surface-2 text-muted"]
          : ["Not online today", "bg-amber-soft text-amber"];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status === "online" && <span className="size-1.5 rounded-full bg-green" />}
      {label}
    </span>
  );
}

function hours(from: string, to: string) {
  const m = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Attendance tab on a field staff member's page. */
export function StaffAttendance({ staffId, firstName, onChange }: { staffId: string; firstName: string; onChange: () => void }) {
  const [rows, setRows] = useState<AttendanceRow[] | null>(null);
  const [ending, setEnding] = useState<AttendanceRow | null>(null);
  const [mapDay, setMapDay] = useState<AttendanceRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => setRows(await listAttendance(staffId)), [staffId]);
  useEffect(() => {
    load();
  }, [load]);

  const confirm = async () => {
    if (!ending) return;
    setBusy(true);
    setError(null);
    try {
      await markOffline(ending.id);
      setEnding(null);
      await load();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!rows) return <SkeletonList count={3} />;
  if (rows.length === 0) {
    return <EmptyState icon={<CalendarCheck className="size-8" />} title="No attendance yet" />;
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3">
        {rows.map((r) => {
          const open = !r.offlineAt;
          return (
            <div key={r.id} className="min-w-0 rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{formatVisitDate(r.date)}</p>
                {open ? (
                  <span className="rounded-full bg-green-soft px-2.5 py-0.5 text-xs font-semibold text-green">Online</span>
                ) : r.byAdmin ? (
                  <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-amber">Marked by admin</span>
                ) : (
                  <span className="text-sm tabular-nums text-muted">{hours(r.onlineAt, r.offlineAt!)}</span>
                )}
              </div>

              <Timeline row={r} />

              <div className={`mt-3 grid gap-2 ${open ? "grid-cols-2" : "grid-cols-1"}`}>
                <Button variant="secondary" onClick={() => setMapDay(r)}>
                  <MapIcon className="size-5 text-primary" /> View map
                </Button>
                {open && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      setEnding(r);
                    }}
                  >
                    Mark offline
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <FullSheet
        open={mapDay !== null}
        onClose={() => setMapDay(null)}
        title={mapDay ? `${firstName}, ${formatVisitDate(mapDay.date)}` : ""}
        footer={
          <Button variant="secondary" className="w-full" onClick={() => setMapDay(null)}>
            Close
          </Button>
        }
      >
        {mapDay && (
          <>
            <RouteMap points={routePoints(mapDay.events)} className="h-[55vh] w-full rounded-xl border border-line" />
            <Timeline row={mapDay} />
          </>
        )}
      </FullSheet>

      <BottomSheet open={ending !== null} onClose={() => !busy && setEnding(null)} title={`Mark ${firstName} offline?`}>
        <p className="text-[15px] text-muted">
          {ending && (ending.date === dateKeyFromToday(0) ? "Their day ends now." : `Closes ${ending.date === dateKeyFromToday(-1) ? "yesterday" : formatVisitDate(ending.date)}'s attendance.`)}
        </p>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setEnding(null)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} onClick={confirm}>
            Mark offline
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}

function LocationLink({ lat, lng }: { lat: number; lng: number }) {
  return (
    <a
      href={mapsLink(lat, lng)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-0.5 text-sm font-semibold text-primary"
    >
      <MapPin className="size-3.5" /> Map
    </a>
  );
}

const COLORS = { start: "#15803d", job: "#0e5bd8", end: "#dc2626" };

/** Pin label for each event: S for online, job number for visits, E for offline. */
function labels(events: DayEvent[]) {
  const jobs = new Map<string, number>();
  return events.map((e) => {
    if (e.kind === "online") return { label: "S", color: COLORS.start };
    if (e.kind === "offline") return { label: "E", color: COLORS.end };
    const key = `${e.ticketId}-${e.kind === "onsite" ? e.at : ""}`;
    if (e.kind === "onsite") jobs.set(key, jobs.size + 1);
    // A finished event shares its visit's number: the most recent onsite.
    return { label: String(e.kind === "onsite" ? jobs.get(key) : jobs.size), color: COLORS.job };
  });
}

/** One pin per place: online, each visit (where they marked onsite), offline. */
function routePoints(events: DayEvent[]): RoutePoint[] {
  const l = labels(events);
  return events.flatMap((e, i) =>
    e.location && e.kind !== "finished" ? [{ lat: e.location.lat, lng: e.location.lng, ...l[i] }] : [],
  );
}

const OUTCOME = { completed: "Job completed", revisit: "Needs another visit" } as const;

function Timeline({ row }: { row: AttendanceRow }) {
  const l = labels(row.events);
  return (
    <ol className="mt-3 space-y-2.5">
      {row.events.map((e, i) => {
        const showPin = e.kind !== "finished";
        const title =
          e.kind === "online"
            ? "Online"
            : e.kind === "offline"
              ? row.byAdmin
                ? `Offline, by ${row.offlineByName ?? "admin"}`
                : "Offline"
              : e.kind === "onsite"
                ? "Onsite"
                : OUTCOME[e.outcome ?? "completed"];
        return (
          <li key={i} className="flex items-start gap-3">
            <span className="grid w-7 shrink-0 place-items-center">
              {showPin ? (
                <span
                  className="grid size-6 place-items-center rounded-full text-xs font-bold text-white"
                  style={{ background: l[i].color }}
                >
                  {l[i].label}
                </span>
              ) : (
                <span className="mt-1 h-4 w-px bg-line" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className={`font-medium ${showPin ? "" : "text-muted"}`}>{title}</span>
                {e.kind === "onsite" && e.ticketId && (
                  <Link href={`/admin/tickets/${e.ticketId}`} className="text-sm font-semibold text-primary">
                    {e.ticketNo}
                  </Link>
                )}
              </span>
              {e.kind === "onsite" && e.customerName && (
                <span className="block truncate text-sm text-muted">{e.customerName}</span>
              )}
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="text-[15px] tabular-nums">
                {e.kind === "offline" && row.byAdmin ? formatDateTime(e.at) : formatTime(e.at)}
              </span>
              {e.location && <LocationLink lat={e.location.lat} lng={e.location.lng} />}
            </span>
          </li>
        );
      })}
      {!row.offlineAt && (
        <li className="flex items-center gap-3 text-muted">
          <span className="grid w-7 shrink-0 place-items-center">
            <span className="size-2.5 rounded-full bg-green" />
          </span>
          <span className="text-sm">Still online</span>
        </li>
      )}
    </ol>
  );
}
