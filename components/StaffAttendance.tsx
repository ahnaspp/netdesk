"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Map as MapIcon, MapPin } from "lucide-react";
import {
  getAttendanceMonth,
  markOffline,
  type AttendanceMonth,
  type AttendanceRow,
  type DayEvent,
  type DayStatus,
  type StaffRow,
} from "@/lib/data/admin";
import { dateKeyFromToday, formatTime, formatVisitDate, toDateKey } from "@/lib/format";
import { mapsLink } from "@/lib/geo";
import { BottomSheet } from "@/components/BottomSheet";
import { FullSheet } from "@/components/FullSheet";
import type { RoutePoint } from "@/components/RouteMap";

const RouteMap = dynamic(() => import("@/components/RouteMap").then((m) => m.RouteMap), {
  ssr: false,
  loading: () => <div className="h-[55vh] w-full animate-pulse rounded-xl bg-surface-2" />,
});
import { Button, ErrorNote, SkeletonList } from "@/components/ui";

/** Small status chip for a field staff member's attendance today. */
export function AttendanceChip({ attendance }: { attendance: StaffRow["attendance"] }) {
  if (!attendance) return null;
  const { status, onlineAt } = attendance;
  const [label, cls] =
    status === "online"
      ? [`Working since ${formatTime(onlineAt!)}`, "bg-green-soft text-green"]
      : status === "forgot"
        ? ["Day not ended", "bg-violet-soft text-violet"]
        : status === "ended"
          ? ["Day ended", "bg-surface-2 text-muted"]
          : ["Day not started", "bg-amber-soft text-amber"];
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

const DOT: Record<DayStatus, string> = {
  worked: "bg-green",
  absent: "bg-red",
  forgot: "bg-violet",
  admin: "bg-amber",
  live: "bg-green ring-2 ring-green/30 [animation:live-pulse_2s_ease-in-out_infinite]",
};

const LEGEND: [DayStatus, string][] = [
  ["worked", "Worked"],
  ["absent", "Absent"],
  ["forgot", "Day not ended"],
  ["admin", "Ended by admin"],
  ["live", "Working now"],
];

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Attendance tab on a field staff member's page: a month calendar and the chosen day. */
export function StaffAttendance({
  staffId,
  firstName,
  onChange,
}: {
  staffId: string;
  firstName: string;
  onChange: () => void;
}) {
  const today = dateKeyFromToday(0);
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<AttendanceMonth | null>(null);
  const [ending, setEnding] = useState<AttendanceRow | null>(null);
  const [endTime, setEndTime] = useState("18:00");
  const [mapDay, setMapDay] = useState<AttendanceRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Month picker: open when not null, showing this year.
  const [pickYear, setPickYear] = useState<number | null>(null);
  // Kept across months so the picker knows the limits while a month loads.
  const [firstMonth, setFirstMonth] = useState<{ y: number; m: number } | null>(null);

  const load = useCallback(async () => setData(await getAttendanceMonth(staffId, month.y, month.m)), [staffId, month]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (data) setFirstMonth(data.firstMonth);
  }, [data]);

  const thisYear = Number(today.slice(0, 4));
  const thisMonthNo = Number(today.slice(5, 7));
  const atFirst = firstMonth !== null && month.y === firstMonth.y && month.m === firstMonth.m;
  const canPick = (y: number, m: number) =>
    (y < thisYear || (y === thisYear && m <= thisMonthNo)) &&
    (!firstMonth || y > firstMonth.y || (y === firstMonth.y && m >= firstMonth.m));

  const thisMonth = month.y === Number(today.slice(0, 4)) && month.m === Number(today.slice(5, 7));
  const go = (step: number) => {
    const d = new Date(month.y, month.m - 1 + step, 1);
    show(d.getFullYear(), d.getMonth() + 1);
  };
  const show = (y: number, m: number) => {
    const next = { y, m };
    setPickYear(null);
    setData(null);
    setMonth(next);
    // Today in the current month, otherwise the month's last day.
    const isCurrent = next.y === Number(today.slice(0, 4)) && next.m === Number(today.slice(5, 7));
    setSelected(isCurrent ? today : toDateKey(new Date(y, m, 0)));
  };

  const confirm = async () => {
    if (!ending) return;
    setBusy(true);
    setError(null);
    try {
      await markOffline(ending.id, endTime);
      setEnding(null);
      await load();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const monthName = new Date(month.y, month.m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  // Blank cells before the 1st, with Monday as the first column.
  const lead = (new Date(month.y, month.m - 1, 1).getDay() + 6) % 7;
  const record = data?.records[selected] ?? null;
  const status = data?.days.find((d) => d.date === selected)?.status ?? null;

  return (
    <>
      <section className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className="mb-2 flex items-center">
          <button
            type="button"
            onClick={() => (pickYear !== null ? setPickYear(pickYear - 1) : go(-1))}
            disabled={pickYear !== null ? firstMonth !== null && pickYear <= firstMonth.y : atFirst}
            aria-label={pickYear !== null ? "Previous year" : "Previous month"}
            className="grid size-10 place-items-center rounded-lg text-muted active:bg-surface-2 disabled:opacity-30"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setPickYear(pickYear !== null ? null : month.y)}
            aria-expanded={pickYear !== null}
            className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg font-semibold active:bg-surface-2"
          >
            {pickYear !== null ? pickYear : monthName}
            <ChevronDown
              className={`size-4 text-muted transition-transform ${pickYear !== null ? "rotate-180" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={() => (pickYear !== null ? setPickYear(pickYear + 1) : go(1))}
            disabled={pickYear !== null ? pickYear >= thisYear : thisMonth}
            aria-label={pickYear !== null ? "Next year" : "Next month"}
            className="grid size-10 place-items-center rounded-lg text-muted active:bg-surface-2 disabled:opacity-30"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        {pickYear !== null && (
          <div className="grid grid-cols-3 gap-2 py-1">
            {Array.from({ length: 12 }, (_, i) => {
              const m = i + 1;
              const current = pickYear === month.y && m === month.m;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={!canPick(pickYear, m)}
                  onClick={() => show(pickYear, m)}
                  aria-pressed={current}
                  className={`h-12 rounded-lg border-2 text-[15px] disabled:opacity-30 ${
                    current
                      ? "border-primary bg-primary-soft font-semibold"
                      : "border-transparent bg-surface-2 active:bg-line"
                  }`}
                >
                  {new Date(pickYear, i, 1).toLocaleDateString(undefined, { month: "short" })}
                </button>
              );
            })}
          </div>
        )}

        {pickYear === null && (
          <>
            <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthName}>
              {WEEKDAYS.map((w, i) => (
                <span key={i} className={`pb-1 text-xs font-medium ${i === 6 ? "text-red" : "text-muted"}`}>
                  {w}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <span key={`b${i}`} />
              ))}
              {data
                ? data.days.map(({ date, status: st }, i) => {
                    const day = i + 1;
                    const sunday = (lead + i) % 7 === 6;
                    const isToday = date === today;
                    const isSel = date === selected;
                    const future = date > today;
                    return (
                      <button
                        key={date}
                        type="button"
                        disabled={future}
                        onClick={() => setSelected(date)}
                        aria-pressed={isSel}
                        aria-label={`${formatVisitDate(date)}${st ? `, ${LEGEND.find((l) => l[0] === st)![1]}` : ""}`}
                        className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg border-2 text-sm tabular-nums disabled:opacity-40 ${
                          isSel
                            ? "border-primary bg-primary-soft font-semibold"
                            : "border-transparent active:bg-surface-2"
                        } ${isToday ? "font-semibold" : ""}`}
                      >
                        {isToday && <span className="text-[9px] leading-none font-semibold text-primary">Today</span>}
                        <span className={sunday ? "text-red" : ""}>{day}</span>
                        <span className={`size-1.5 rounded-full ${st ? DOT[st] : ""}`} />
                      </button>
                    );
                  })
                : Array.from({ length: 30 }, (_, i) => (
                    <span key={i} className="h-12 animate-pulse rounded-lg bg-surface-2" />
                  ))}
            </div>

            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 px-1 text-xs text-muted">
              {LEGEND.map(([k, label]) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span className={`size-1.5 shrink-0 rounded-full ${DOT[k]}`} />
                  {label}
                </li>
              ))}
            </ul>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <Stat label="Days worked" value={data?.stats.worked} />
              <Stat label="Absent" value={data?.stats.absent} warn />
              <Stat label="Forgot to end" value={data?.stats.missedOffline} />
            </div>
          </>
        )}
      </section>

      <section className="mt-3 min-w-0 rounded-2xl border border-line bg-surface p-4">
        {!data ? (
          <SkeletonList count={1} />
        ) : record ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{dayTitle(selected, today)}</p>
              {!record.offlineAt ? (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    status === "forgot" ? "bg-violet-soft text-violet" : "bg-green-soft text-green"
                  }`}
                >
                  {status === "forgot" ? "Day not ended" : "Working"}
                </span>
              ) : (
                <span className="text-sm tabular-nums text-muted">{hours(record.onlineAt, record.offlineAt)}</span>
              )}
            </div>

            <Timeline row={record} />

            {(record.onlineLocation || !record.offlineAt) && (
              <div
                className={`mt-3 grid gap-2 ${!record.offlineAt && record.onlineLocation ? "grid-cols-2" : "grid-cols-1"}`}
              >
                {record.onlineLocation && (
                  <Button variant="secondary" onClick={() => setMapDay(record)}>
                    <MapIcon className="size-5 text-primary" /> View map
                  </Button>
                )}
                {!record.offlineAt && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      setEndTime(defaultEndTime(record));
                      setEnding(record);
                    }}
                  >
                    End day
                  </Button>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="py-2 text-center">
            <p className="font-semibold">{dayTitle(selected, today)}</p>
            <p className={`mt-1 text-[15px] ${status === "absent" ? "font-medium text-red" : "text-muted"}`}>
              {status === "absent" ? "Absent" : selected === today ? "Day not started" : "No attendance"}
            </p>
          </div>
        )}
      </section>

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

      <BottomSheet open={ending !== null} onClose={() => !busy && setEnding(null)} title={`End ${firstName}'s day`}>
        {ending && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-[15px] font-medium">Date</span>
              <p className="mt-1.5 flex min-h-12 items-center rounded-xl bg-surface-2 px-3 text-[15px]">
                {dayTitle(ending.date, today).replace(/^(Today|Yesterday), /, "")}
              </p>
            </div>
            <label className="block">
              <span className="text-[15px] font-medium">Ended at</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1.5 block min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>
          </div>
        )}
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
            End day
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}

/** "Today, Sun 13 Dec", "Yesterday, Sat 12 Dec" or "Fri 11 Dec". */
function dayTitle(key: string, today: string) {
  const [y, m, d] = key.split("-").map(Number);
  const full = new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  if (key === today) return `Today, ${full}`;
  if (key === dateKeyFromToday(-1)) return `Yesterday, ${full}`;
  return full;
}

function Stat({ label, value, warn }: { label: string; value: number | undefined; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-surface-2 px-2 py-2 text-center">
      <p className={`text-lg font-semibold tabular-nums ${warn && value ? "text-red" : ""}`}>{value ?? "–"}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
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

/** One pin per place: online, each visit (onsite & finished), offline. */
function routePoints(events: DayEvent[]): RoutePoint[] {
  const l = labels(events);
  return events.flatMap((e, i) => {
    if (!e.location) return [];
    const outline = e.kind === "finished";
    const title =
      e.kind === "online"
        ? "Day Started"
        : e.kind === "offline"
          ? "Day Ended"
          : `${e.kind === "onsite" ? "Job Started" : "Job Ended"}${e.ticketNo ? ` (${e.ticketNo})` : ""}`;
    return [{ lat: e.location.lat, lng: e.location.lng, ...l[i], outline, title }];
  });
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
            ? "Day Started"
            : e.kind === "offline"
              ? row.byAdmin
                ? `Day Ended, set by ${row.offlineByName ?? "admin"}`
                : "Day Ended"
              : e.kind === "onsite"
                ? "Job Started"
                : "Job Ended";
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
                <span className="flex flex-col items-center">
                  <span className="h-2.5 w-px bg-line" />
                  <span
                    className="size-2.5 rounded-full border-2 bg-surface"
                    style={{ borderColor: l[i].color }}
                  />
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{title}</span>
                {(e.kind === "onsite" || e.kind === "finished") && e.ticketId && (
                  <Link href={`/admin/tickets/${e.ticketId}`} className="text-sm font-semibold text-primary">
                    {e.ticketNo}
                  </Link>
                )}
              </span>
              {e.kind === "onsite" && e.customerName && (
                <span className="block truncate text-sm text-muted">{e.customerName}</span>
              )}
              {e.kind === "finished" && (
                <span className="block truncate text-sm text-muted">
                  {OUTCOME[e.outcome ?? "completed"]}
                </span>
              )}
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="text-[15px] tabular-nums">{formatTime(e.at)}</span>
              {e.location && <LocationLink lat={e.location.lat} lng={e.location.lng} />}
            </span>
          </li>
        );
      })}
      {!row.offlineAt && (
        <li className="flex items-center gap-3 text-muted">
          <span className="grid w-7 shrink-0 place-items-center">
            <span className={`size-2.5 rounded-full ${row.date < dateKeyFromToday(0) ? "bg-violet" : "bg-green"}`} />
          </span>
          <span className="text-sm">{row.date < dateKeyFromToday(0) ? "Day not ended" : "Still working"}</span>
        </li>
      )}
    </ol>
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

/**
 * The end time to suggest when the admin ends a day: 6:00 PM, or later if
 * their last job finished after that, but never in the future.
 */
function defaultEndTime(row: AttendanceRow) {
  const [y, m, d] = row.date.split("-").map(Number);
  let end = new Date(y, m - 1, d, 18, 0);
  for (const e of row.events) {
    if (e.kind !== "onsite" && e.kind !== "finished") continue;
    const t = new Date(e.at);
    t.setSeconds(0, 0);
    if (t > end) end = new Date(t.getTime() + 60_000);
  }
  const now = new Date();
  if (end > now) end = now;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(end.getHours())}:${pad(end.getMinutes())}`;
}
