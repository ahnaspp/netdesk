"use client";

import { useState } from "react";
import { CircleCheck, MapPin, Power } from "lucide-react";
import { goOffline, goOnline, type MyAttendance } from "@/lib/data/field";
import { endOfficeDay, startOfficeDay } from "@/lib/data/office";
import { getCurrentLocation } from "@/lib/geo";
import { dateKeyFromToday, formatTime, formatVisitDate } from "@/lib/format";
import { BottomSheet } from "@/components/BottomSheet";
import { Button, ErrorNote } from "@/components/ui";

/** Field staff record their location and must be in range; office staff don't. */
type Mode = "field" | "office";

/** Shown until staff start their day. Their work stays hidden until then. */
export function StartDay({
  attendance,
  onDone,
  mode = "field",
}: {
  attendance: MyAttendance;
  onDone: () => void;
  mode?: Mode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const area = attendance.area;

  const start = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === "office") await startOfficeDay();
      else await goOnline(await getCurrentLocation());
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-6 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary-soft text-primary">
        <Power className="size-8" />
      </span>
      <h2 className="mt-4 text-xl font-semibold">Start your day</h2>
      {area && (
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[15px] text-muted">
          <MapPin className="size-4" /> {area.name}
        </p>
      )}
      {attendance.missedOffline && (
        <p className="mt-4 rounded-xl bg-amber-soft px-3 py-2.5 text-left text-[15px] text-amber-ink">
          You didn&rsquo;t end your day{" "}
          {attendance.missedOffline === dateKeyFromToday(-1) ? "yesterday" : `on ${formatVisitDate(attendance.missedOffline)}`}.
          Ask your admin to end it.
        </p>
      )}
      {error && (
        <div className="mt-4 text-left">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <Button className="mt-5 w-full text-[17px]" variant="success" loading={busy} onClick={start}>
        {busy ? (mode === "field" ? "Getting your location…" : "Starting…") : "Start day"}
      </Button>
    </section>
  );
}

/** Shown after ending the day: nothing more until tomorrow. */
export function DayEnded({ attendance }: { attendance: MyAttendance }) {
  const r = attendance.record!;
  return (
    <section className="rounded-3xl border border-line bg-surface p-6 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-green-soft text-green">
        <CircleCheck className="size-8" />
      </span>
      <h2 className="mt-4 text-xl font-semibold">Day ended</h2>
      <p className="mt-1 text-[15px] tabular-nums text-muted">
        {formatTime(r.onlineAt)} – {formatTime(r.offlineAt!)}
      </p>
    </section>
  );
}

/** "Day started 8:55 AM" with End day, at the top of My jobs (field) or Jobs (office). */
export function OnlineBar({
  attendance,
  onDone,
  mode = "field",
}: {
  attendance: MyAttendance;
  onDone: () => void;
  mode?: Mode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const end = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === "office") await endOfficeDay();
      else await goOffline(await getCurrentLocation());
      setOpen(false);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl border border-green/30 bg-green-soft px-4 py-2.5">
        <span className="size-2.5 shrink-0 rounded-full bg-green [animation:live-pulse_2s_ease-in-out_infinite]" />
        <span className="flex-1 text-[15px] font-semibold text-green">
          Day started {formatTime(attendance.record!.onlineAt)}
        </span>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className="min-h-10 shrink-0 rounded-lg border border-green/50 bg-surface px-3.5 text-[15px] font-semibold text-green active:bg-green-soft"
        >
          End day
        </button>
      </div>

      <BottomSheet open={open} onClose={() => !busy && setOpen(false)} title="End your day?">
        <p className="text-[15px] text-muted">You can&rsquo;t start again until tomorrow.</p>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} onClick={end}>
            {busy ? (mode === "field" ? "Locating…" : "Ending…") : "End day"}
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
