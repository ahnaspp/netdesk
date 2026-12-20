// Admin data with Supabase: staff and settings. Same functions and results as
// the sample-data versions in lib/data/admin.ts, which call these when
// Supabase is set up.

import { createStaffAction, resetPasswordAction, updateStaffAction } from "@/app/admin/staff/actions";
import type { AreaRow, AttendanceStatus, StaffInput, StaffRow } from "@/lib/data/admin";
import { JOB_SELECT, STAFF_COLUMNS, toArea, toIssueType, toItem, toPlan, toStaff, toSummary } from "@/lib/data/live/map";
import { toDateKey } from "@/lib/format";
import { must, supabase } from "@/lib/supabase/client";
import type { IssueType, Item, ItemUnit, LatLng, Plan, TicketSummary } from "@/lib/types";

const OPEN = ["assigned", "in_progress", "revisit"];
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// Staff ---------------------------------------------------------------------

export async function listStaff(): Promise<StaffRow[]> {
  const sb = supabase();
  const today = toDateKey(new Date());
  const [staff, jobs, onsite, days] = await Promise.all([
    must(sb.from("staff").select(STAFF_COLUMNS)),
    must(sb.from("jobs").select("assigned_to").in("status", OPEN).not("assigned_to", "is", null)),
    must(sb.from("work_logs").select("staff_id").is("end_time", null)),
    must(sb.from("attendance").select("staff_id, date, online_at, offline_at").or(`date.eq.${today},offline_at.is.null`)),
  ]);
  return staff
    .map((r) => {
      const s = toStaff(r);
      const mine = days.filter((d) => d.staff_id === s.id);
      const todayRec = mine.find((d) => d.date === today);
      let status: AttendanceStatus = "not_started";
      if (todayRec && !todayRec.offline_at) status = "online";
      else if (mine.some((d) => d.date < today && !d.offline_at)) status = "forgot";
      else if (todayRec) status = "ended";
      return {
        ...s,
        openTickets: jobs.filter((j) => j.assigned_to === s.id).length,
        workingNow: onsite.some((w) => w.staff_id === s.id),
        attendance:
          s.role === "admin" ? null : { status, onlineAt: status === "online" ? todayRec!.online_at : null },
      };
    })
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.fullName.localeCompare(b.fullName));
}

export async function getStaff(id: string): Promise<StaffRow | null> {
  return (await listStaff()).find((s) => s.id === id) ?? null;
}

export async function createStaff(input: StaffInput & { password: string }): Promise<string> {
  const { password, ...rest } = input;
  const r = await createStaffAction(rest, password);
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

export async function updateStaff(id: string, input: StaffInput): Promise<void> {
  const r = await updateStaffAction(id, input);
  if (!r.ok) throw new Error(r.error);
}

export async function resetPassword(id: string, password: string): Promise<void> {
  const r = await resetPasswordAction(id, password);
  if (!r.ok) throw new Error(r.error);
}

export async function setStaffActive(id: string, active: boolean): Promise<{ unassigned: number }> {
  const moved = await must(supabase().rpc("set_staff_active", { p_staff_id: id, p_active: active }));
  return { unassigned: Number(moved) || 0 };
}

/** All jobs ever assigned to a field staff member, newest first. */
export async function getStaffTickets(staffId: string): Promise<TicketSummary[]> {
  const rows = await must(
    supabase().from("jobs").select(JOB_SELECT).eq("assigned_to", staffId).order("created_at", { ascending: false }),
  );
  return rows.map(toSummary);
}

// Areas ---------------------------------------------------------------------

export async function listAreas(): Promise<AreaRow[]> {
  const sb = supabase();
  const [areas, customers, staff] = await Promise.all([
    must(sb.from("areas").select("*").order("name")),
    must(sb.from("customers").select("area_id")),
    must(sb.from("staff").select("area_id").eq("is_active", true)),
  ]);
  return areas.map((r) => ({
    ...toArea(r),
    customers: customers.filter((c) => c.area_id === r.id).length,
    fieldStaff: staff.filter((s) => s.area_id === r.id).length,
  }));
}

export async function saveArea(id: string | null, input: { name: string; exchange: LatLng | null; rangeKm: number }) {
  if (!clean(input.name)) throw new Error("Enter the area name.");
  if (!Number.isFinite(input.rangeKm) || input.rangeKm < 1 || input.rangeKm > 50) {
    throw new Error("Enter a range between 1 and 50 km.");
  }
  const values = {
    name: clean(input.name),
    exchange_lat: input.exchange?.lat ?? null,
    exchange_lng: input.exchange?.lng ?? null,
    range_km: input.rangeKm,
  };
  const sb = supabase();
  await must(id ? sb.from("areas").update(values).eq("id", id) : sb.from("areas").insert(values));
}

export async function deleteArea(id: string): Promise<void> {
  await must(supabase().from("areas").delete().eq("id", id));
}

// Items, complaint types, plans ---------------------------------------------

const byActive = <T extends { isActive: boolean; name: string }>(list: T[]) =>
  list.sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));

export async function listItems(): Promise<Item[]> {
  return byActive((await must(supabase().from("items").select("*"))).map(toItem));
}

export async function saveItem(id: string | null, input: { name: string; unit: ItemUnit; isActive: boolean }) {
  if (!clean(input.name)) throw new Error("Enter the item name.");
  const sb = supabase();
  const values = { name: clean(input.name), unit: input.unit };
  await must(
    id ? sb.from("items").update({ ...values, is_active: input.isActive }).eq("id", id) : sb.from("items").insert(values),
  );
}

export async function listIssueTypes(): Promise<IssueType[]> {
  return byActive((await must(supabase().from("issue_types").select("*"))).map(toIssueType));
}

export async function saveIssueType(id: string | null, input: { name: string; isActive: boolean }) {
  if (!clean(input.name)) throw new Error("Enter the complaint type.");
  const sb = supabase();
  await must(
    id
      ? sb.from("issue_types").update({ name: clean(input.name), is_active: input.isActive }).eq("id", id)
      : sb.from("issue_types").insert({ name: clean(input.name) }),
  );
}

export async function listPlans(): Promise<Plan[]> {
  return byActive((await must(supabase().from("plans").select("*"))).map(toPlan));
}

export async function savePlan(id: string | null, input: { name: string; isActive: boolean }) {
  if (!clean(input.name)) throw new Error("Enter the plan name.");
  const sb = supabase();
  await must(
    id
      ? sb.from("plans").update({ name: clean(input.name), is_active: input.isActive }).eq("id", id)
      : sb.from("plans").insert({ name: clean(input.name) }),
  );
}
