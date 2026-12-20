// Field staff data with Supabase. Same functions and results as the
// sample-data versions in lib/data/field.ts, which call these when Supabase is
// set up. Rules (start your day first, range, items, notes) are checked by the
// database functions; their messages come back as they are.

import type { PastJob, TodaySummary } from "@/lib/data/field";
import { JOB_SELECT, toArea, toItem, toSummary, toWorkLog } from "@/lib/data/live/map";
import { myAttendanceLive } from "@/lib/data/live/office";
import type { MyAttendance } from "@/lib/data/shared";
import { toDateKey } from "@/lib/format";
import { must, supabase } from "@/lib/supabase/client";
import type { GeoPoint, Item, LatLng, TicketDetail, TicketSummary } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

async function myId(): Promise<string> {
  const { data } = await supabase().auth.getClaims();
  const id = data?.claims?.sub as string | undefined;
  if (!id) throw new Error("Sign in again.");
  return id;
}

const isToday = (iso: string | null) => !!iso && toDateKey(new Date(iso)) === toDateKey(new Date());

export async function getMyTickets(): Promise<TicketSummary[]> {
  const rows = await must(
    supabase()
      .from("jobs")
      .select(JOB_SELECT)
      .eq("assigned_to", await myId())
      .neq("type", "enquiry")
      .neq("status", "cancelled")
      .order("visit_date", { ascending: true }),
  );
  return rows.map(toSummary);
}

export async function getTicket(id: string): Promise<TicketDetail | null> {
  const r = await must(
    supabase()
      .from("jobs")
      .select(`${JOB_SELECT}, job_items(*, item:items(*))`)
      .eq("id", id)
      .eq("assigned_to", await myId())
      .maybeSingle(),
  );
  if (!r) return null;
  return {
    ...toSummary(r),
    workLogs: (r.work_logs as Row[]).map(toWorkLog).sort((a, b) => b.startTime.localeCompare(a.startTime)),
    items: (r.job_items as Row[]).map((i) => ({
      id: i.id,
      ticketId: i.job_id,
      itemId: i.item_id,
      quantity: Number(i.quantity),
      item: toItem(i.item),
    })),
  };
}

export async function getActiveItems(): Promise<Item[]> {
  return (await must(supabase().from("items").select("*").eq("is_active", true).order("name"))).map(toItem);
}

export async function startWork(ticketId: string, location: GeoPoint): Promise<void> {
  await must(
    supabase().rpc("start_work", {
      p_job_id: ticketId,
      p_lat: location.lat,
      p_lng: location.lng,
      p_accuracy: location.accuracy,
    }),
  );
}

export async function finishWork(
  ticketId: string,
  location: GeoPoint,
  outcome: "completed" | "revisit",
  note: string,
  items: { itemId: string; quantity: number }[],
): Promise<void> {
  const used = items.filter((i) => i.quantity > 0).map((i) => ({ item_id: i.itemId, quantity: i.quantity }));
  await must(
    supabase().rpc("finish_work", {
      p_job_id: ticketId,
      p_lat: location.lat,
      p_lng: location.lng,
      p_accuracy: location.accuracy,
      p_outcome: outcome,
      p_note: note,
      p_items: used,
      // The Finish work screen only sends no items for a completed job when
      // "No items used" is ticked.
      p_no_items: used.length === 0,
    }),
  );
}

export async function updateCustomerLocation(ticketId: string, location: LatLng): Promise<void> {
  await must(supabase().rpc("update_customer_location", { p_job_id: ticketId, p_lat: location.lat, p_lng: location.lng }));
}

export async function updateOpticalPower(ticketId: string, value: number): Promise<number> {
  return Number(await must(supabase().rpc("update_optical_power", { p_job_id: ticketId, p_value: value })));
}

export async function getTodaySummary(): Promise<TodaySummary> {
  const sb = supabase();
  const me = await myId();
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const [staff, done, visits] = await Promise.all([
    must(sb.from("staff").select("full_name").eq("id", me).single()),
    must(sb.from("jobs").select("type, closed_at").eq("assigned_to", me).eq("status", "completed").gte("closed_at", since.toISOString())),
    must(sb.from("work_logs").select("start_time, end_time").eq("staff_id", me).gte("end_time", since.toISOString())),
  ]);
  const doneToday = done.filter((j) => isToday(j.closed_at));
  const finished = visits.filter((v) => isToday(v.end_time));
  const minutes = finished.reduce(
    (sum, v) => sum + (new Date(v.end_time).getTime() - new Date(v.start_time).getTime()) / 60_000,
    0,
  );
  return {
    firstName: staff.full_name.split(" ")[0],
    installationsDone: doneToday.filter((j) => j.type === "installation").length,
    complaintsClosed: doneToday.filter((j) => j.type === "complaint").length,
    visitsToday: finished.length,
    avgOnsiteMinutes: finished.length ? Math.round(minutes / finished.length) : null,
  };
}

// Attendance ----------------------------------------------------------------

export async function getMyAttendance(): Promise<MyAttendance> {
  const sb = supabase();
  const me = await must(sb.from("staff").select("area:areas(*)").eq("id", await myId()).single());
  return myAttendanceLive((me as Row).area ? toArea((me as Row).area) : null);
}

export async function goOnline(location: GeoPoint): Promise<void> {
  await must(supabase().rpc("start_day", { p_lat: location.lat, p_lng: location.lng, p_accuracy: location.accuracy }));
}

export async function goOffline(location: GeoPoint): Promise<void> {
  await must(supabase().rpc("end_day", { p_lat: location.lat, p_lng: location.lng, p_accuracy: location.accuracy }));
}

// Previous jobs ---------------------------------------------------------------

export async function getPastJobs(ticketId: string): Promise<PastJob[]> {
  const sb = supabase();
  const current = await must(
    sb.from("jobs").select("customer_id").eq("id", ticketId).eq("assigned_to", await myId()).maybeSingle(),
  );
  if (!current) return [];
  const rows = await must(
    sb
      .from("jobs")
      .select(
        `id, job_no, type, closed_at, optical_power,
        issue_type:issue_types(name), plan:plans(name),
        assignee:staff!jobs_assigned_to_fkey(full_name),
        work_logs(note, start_time, end_time),
        job_items(quantity, item:items(name, unit))`,
      )
      .eq("customer_id", current.customer_id)
      .neq("id", ticketId)
      .neq("type", "enquiry")
      .eq("status", "completed")
      .order("closed_at", { ascending: false }),
  );
  return rows.map((t: Row) => {
    const last = ((t.work_logs ?? []) as Row[])
      .filter((l) => l.end_time)
      .sort((a, b) => b.start_time.localeCompare(a.start_time))[0];
    return {
      id: t.id,
      ticketNo: t.job_no,
      type: t.type,
      title: t.type === "complaint" ? (t.issue_type?.name ?? null) : (t.plan?.name ?? null),
      closedAt: t.closed_at,
      by: t.assignee?.full_name ?? null,
      note: last?.note ?? null,
      items: ((t.job_items ?? []) as Row[]).map((i) => ({
        name: i.item?.name ?? "Item",
        quantity: Number(i.quantity),
        unit: i.item?.unit ?? "nos",
      })),
      opticalPower: t.optical_power === null ? null : Number(t.optical_power),
    };
  });
}
