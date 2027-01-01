// Data access for the admin screens. Same rule as the other files in
// lib/data: pages only call these functions.
//
// With Supabase set up, staff and settings come from lib/data/live/admin.ts.
// Creating sign-ins and changing passwords run as server actions with the
// secret key (app/admin/staff/actions.ts); the key never reaches the browser.

import * as db from "@/lib/data/mock-data";
import { byPlanName, cleanCode } from "@/lib/format";
import { checkPlan, type PlanInput } from "@/lib/plans";
import * as live from "@/lib/data/live/admin";
import { supabaseEnabled } from "@/lib/supabase/config";
import { attendanceState, delay, newId, profile, summarise, todayKey, type StaffProfile } from "@/lib/data/shared";
import type { Area, Attendance, IssueType, Item, ItemUnit, LatLng, Plan, Role, TicketSummary } from "@/lib/types";

const ME = db.DEMO_USERS.admin;

/**
 * Field staff attendance at a glance: online now, offline (day ended),
 * not online yet today, or still online from an earlier day (forgot to go offline).
 */
export type AttendanceStatus = "online" | "ended" | "not_started" | "forgot";

export type StaffRow = StaffProfile & {
  openTickets: number;
  workingNow: boolean;
  /** Field staff only. */
  attendance: { status: AttendanceStatus; onlineAt: string | null } | null;
};

function attendanceOf(staffId: string): StaffRow["attendance"] {
  const forgot = db.attendance.some((a) => a.staffId === staffId && !a.offlineAt && a.date < todayKey());
  const { state, record } = attendanceState(staffId);
  if (state === "online") return { status: "online", onlineAt: record!.onlineAt };
  if (forgot) return { status: "forgot", onlineAt: null };
  return { status: state, onlineAt: record?.onlineAt ?? null };
}

export interface StaffInput {
  fullName: string;
  /** Optional. Empty string means no email. */
  email: string;
  /** Used to sign in, so it must be unique. */
  phone: string;
  role: Role;
  areaId: string | null;
}

/** Keeps the last 10 digits, so "+91 98000 00001" and "9800000001" match. */
export const normalisePhone = (p: string) => p.replace(/\D/g, "").slice(-10);

const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const sameName = (a: string, b: string) => clean(a).toLowerCase() === clean(b).toLowerCase();

const row = (id: string): StaffRow => {
  const p = profile(id);
  return {
    ...p,
    openTickets: openTicketsFor(id).length,
    workingNow: db.workLogs.some((l) => l.staffId === id && l.endTime === null),
    attendance: p.role === "admin" ? null : attendanceOf(id),
  };
};

const openTicketsFor = (staffId: string) =>
  db.tickets.filter(
    (t) => t.assignedTo === staffId && (t.status === "assigned" || t.status === "in_progress" || t.status === "revisit"),
  );

function validateStaff(input: StaffInput, editingId?: string) {
  if (!clean(input.fullName)) throw new Error("Enter the staff member's name.");
  const phone = normalisePhone(input.phone);
  if (phone.length !== 10) throw new Error("Enter a 10-digit mobile number.");
  if (db.staff.some((s) => s.phone === phone && s.id !== editingId)) {
    throw new Error("Another staff member already uses this mobile number.");
  }
  const email = input.email.trim().toLowerCase();
  if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid email address, or leave it empty.");
  if (email && db.staff.some((s) => s.email?.toLowerCase() === email && s.id !== editingId)) {
    throw new Error("Another staff member already uses this email.");
  }
  if (input.role === "field_staff" && !input.areaId) throw new Error("Choose the area this field staff covers.");
}

// Staff ---------------------------------------------------------------------

export async function listStaff(): Promise<StaffRow[]> {
  if (supabaseEnabled) return live.listStaff();
  await delay();
  return db.staff
    .map((s) => row(s.id))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.fullName.localeCompare(b.fullName));
}

export async function getStaff(id: string): Promise<StaffRow | null> {
  if (supabaseEnabled) return live.getStaff(id);
  await delay(150);
  const s = db.staff.find((x) => x.id === id);
  return s ? row(s.id) : null;
}

/** Creates a staff sign-in (mobile number and password) and their staff record. */
export async function createStaff(input: StaffInput & { password: string }): Promise<string> {
  if (supabaseEnabled) return live.createStaff(input);
  await delay(400);
  validateStaff(input);
  if (input.password.length < 8) throw new Error("The password needs at least 8 characters.");
  const id = newId("staff");
  db.staff.push({
    id,
    fullName: clean(input.fullName),
    email: input.email.trim().toLowerCase() || null,
    phone: normalisePhone(input.phone),
    role: input.role,
    areaId: input.role === "field_staff" ? input.areaId : null,
    isActive: true,
    createdAt: new Date().toISOString(),
  });
  return id;
}

export async function updateStaff(id: string, input: StaffInput): Promise<void> {
  if (supabaseEnabled) return live.updateStaff(id, input);
  await delay(300);
  const s = db.staff.find((x) => x.id === id);
  if (!s) throw new Error("Staff member not found.");
  validateStaff(input, id);
  if (id === ME && input.role !== "admin") throw new Error("You can't remove your own admin role.");
  if (s.role === "field_staff" && input.role !== "field_staff" && openTicketsFor(id).length > 0) {
    throw new Error("This person still has open jobs. Reassign them before changing the role.");
  }
  Object.assign(s, {
    fullName: clean(input.fullName),
    email: input.email.trim().toLowerCase() || null,
    phone: normalisePhone(input.phone),
    role: input.role,
    areaId: input.role === "field_staff" ? input.areaId : null,
  });
}

/**
 * Deactivating stops the person from signing in but keeps their name on old
 * tickets and visits. Tickets they haven't started go back to Unassigned.
 */
export async function setStaffActive(id: string, active: boolean): Promise<{ unassigned: number }> {
  if (supabaseEnabled) return live.setStaffActive(id, active);
  await delay(300);
  const s = db.staff.find((x) => x.id === id);
  if (!s) throw new Error("Staff member not found.");
  if (id === ME) throw new Error("You can't deactivate your own account.");
  let unassigned = 0;
  if (!active) {
    const open = openTicketsFor(id);
    if (open.some((t) => t.status === "in_progress")) {
      throw new Error("This person is on a job right now. Deactivate them after the visit is finished.");
    }
    for (const t of open) {
      t.assignedTo = null;
      t.status = "open";
      unassigned++;
    }
  }
  s.isActive = active;
  return { unassigned };
}

/** Sets a new password for a staff member. */
export async function resetPassword(id: string, password: string): Promise<void> {
  if (supabaseEnabled) return live.resetPassword(id, password);
  await delay(300);
  if (!db.staff.some((x) => x.id === id)) throw new Error("Staff member not found.");
  if (password.length < 8) throw new Error("The password needs at least 8 characters.");
}

/**
 * All tickets ever assigned to a field staff member, newest first.
 * Supabase version: select from tickets where assigned_to = staffId, joined
 * with customers, areas, issue_types and any open work_logs row.
 */
export async function getStaffTickets(staffId: string): Promise<TicketSummary[]> {
  if (supabaseEnabled) return live.getStaffTickets(staffId);
  await delay(200);
  return db.tickets
    .filter((t) => t.assignedTo === staffId)
    .map((t) => summarise(t.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Areas ---------------------------------------------------------------------

export type AreaRow = Area & { customers: number; fieldStaff: number };

export async function listAreas(): Promise<AreaRow[]> {
  if (supabaseEnabled) return live.listAreas();
  await delay(150);
  return db.areas
    .map((a) => ({
      ...a,
      customers: db.customers.filter((c) => c.areaId === a.id).length,
      fieldStaff: db.staff.filter((s) => s.areaId === a.id && s.isActive).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveArea(
  id: string | null,
  input: { name: string; exchangeCode: string; exchange: LatLng | null; rangeKm: number },
): Promise<void> {
  if (supabaseEnabled) return live.saveArea(id, input);
  await delay(250);
  if (!clean(input.name)) throw new Error("Enter the area name.");
  if (db.areas.some((a) => sameName(a.name, input.name) && a.id !== id)) throw new Error("This area already exists.");
  const exchangeCode = cleanCode(input.exchangeCode);
  if (exchangeCode && db.areas.some((a) => a.exchangeCode === exchangeCode && a.id !== id)) {
    throw new Error("Another area already has this exchange code.");
  }
  if (!Number.isFinite(input.rangeKm) || input.rangeKm <= 0 || input.rangeKm > 50) {
    throw new Error("Enter a range between 1 and 50 km.");
  }
  const values = { name: clean(input.name), exchangeCode, exchange: input.exchange, rangeKm: input.rangeKm };
  if (id) Object.assign(db.areas.find((a) => a.id === id)!, values);
  else db.areas.push({ id: newId("area"), ...values });
}

/** Areas can only be deleted while no customer or staff member uses them. */
export async function deleteArea(id: string): Promise<void> {
  if (supabaseEnabled) return live.deleteArea(id);
  await delay(250);
  if (db.customers.some((c) => c.areaId === id) || db.staff.some((s) => s.areaId === id)) {
    throw new Error("Customers or staff are linked to this area, so it can't be deleted. Rename it instead.");
  }
  const i = db.areas.findIndex((a) => a.id === id);
  if (i >= 0) db.areas.splice(i, 1);
}

// Items ---------------------------------------------------------------------

export async function listItems(): Promise<Item[]> {
  if (supabaseEnabled) return live.listItems();
  await delay(150);
  return [...db.items].sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

export async function saveItem(
  id: string | null,
  input: { name: string; unit: ItemUnit; isActive: boolean },
): Promise<void> {
  if (supabaseEnabled) return live.saveItem(id, input);
  await delay(250);
  if (!clean(input.name)) throw new Error("Enter the item name.");
  if (db.items.some((i) => sameName(i.name, input.name) && i.id !== id)) throw new Error("This item already exists.");
  const item = id ? db.items.find((i) => i.id === id) : undefined;
  if (id && !item) throw new Error("Item not found.");
  // Changing the unit would change the meaning of quantities already recorded.
  if (item && item.unit !== input.unit && db.ticketItems.some((t) => t.itemId === id)) {
    throw new Error("This item is already used on jobs, so its unit can't be changed. Add a new item instead.");
  }
  if (item) Object.assign(item, { name: clean(input.name), unit: input.unit, isActive: input.isActive });
  else db.items.push({ id: newId("item"), name: clean(input.name), unit: input.unit, isActive: true });
}

// Complaint types -----------------------------------------------------------

export async function listIssueTypes(): Promise<IssueType[]> {
  if (supabaseEnabled) return live.listIssueTypes();
  await delay(150);
  return [...db.issueTypes].sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

export async function saveIssueType(id: string | null, input: { name: string; isActive: boolean }): Promise<void> {
  if (supabaseEnabled) return live.saveIssueType(id, input);
  await delay(250);
  if (!clean(input.name)) throw new Error("Enter the complaint type.");
  if (db.issueTypes.some((i) => sameName(i.name, input.name) && i.id !== id)) {
    throw new Error("This complaint type already exists.");
  }
  if (id) Object.assign(db.issueTypes.find((i) => i.id === id)!, { name: clean(input.name), isActive: input.isActive });
  else db.issueTypes.push({ id: newId("issue"), name: clean(input.name), isActive: true });
}

// Plans ---------------------------------------------------------------------

export async function listPlans(): Promise<Plan[]> {
  if (supabaseEnabled) return live.listPlans();
  await delay(150);
  return [...db.plans].sort((a, b) => Number(b.isActive) - Number(a.isActive) || byPlanName(a, b));
}

export async function savePlan(id: string | null, input: PlanInput): Promise<void> {
  if (supabaseEnabled) return live.savePlan(id, input);
  await delay(250);
  const cost = checkPlan(input);
  if (db.plans.some((p) => sameName(p.name, input.name) && p.cost === cost && p.id !== id)) {
    throw new Error("This plan already exists at this price.");
  }
  if (id) Object.assign(db.plans.find((p) => p.id === id)!, { name: clean(input.name), cost, isActive: input.isActive });
  else db.plans.push({ id: newId("plan"), name: clean(input.name), cost, isActive: true });
}

// Attendance ----------------------------------------------------------------

/** One recorded point in a field staff member's day, in time order. */
export type DayEvent = {
  kind: "online" | "onsite" | "finished" | "offline";
  at: string;
  /** Null only when the admin marked them offline. */
  location: LatLng | null;
  ticketId?: string;
  ticketNo?: string;
  customerName?: string;
  outcome?: "completed" | "revisit" | null;
};

export type AttendanceRow = Attendance & { offlineByName: string | null; byAdmin: boolean; events: DayEvent[] };

/** Online, each job visit (onsite and finished) and offline, for one day. */
function dayEvents(a: Attendance): DayEvent[] {
  const from = a.onlineAt;
  const to = a.offlineAt ?? new Date().toISOString();
  const events: DayEvent[] = [{ kind: "online", at: a.onlineAt, location: a.onlineLocation }];
  for (const l of db.workLogs) {
    if (l.staffId !== a.staffId || l.startTime < from || l.startTime > to) continue;
    const t = db.tickets.find((x) => x.id === l.ticketId);
    const c = t ? db.customers.find((x) => x.id === t.customerId) : undefined;
    const job = { ticketId: l.ticketId, ticketNo: t?.ticketNo, customerName: c?.name };
    events.push({ kind: "onsite", at: l.startTime, location: l.start, ...job });
    if (l.endTime) events.push({ kind: "finished", at: l.endTime, location: l.end, outcome: l.outcome, ...job });
  }
  if (a.offlineAt) events.push({ kind: "offline", at: a.offlineAt, location: a.offlineLocation });
  return events.sort((x, y) => x.at.localeCompare(y.at));
}

export type DayStatus = "worked" | "absent" | "forgot" | "admin" | "live";

export type AttendanceMonth = {
  /** One entry per day of the month; status is null for days not counted. */
  days: { date: string; status: DayStatus | null }[];
  /** Attendance records in the month, keyed by date. */
  records: Record<string, AttendanceRow>;
  stats: { worked: number; absent: number; missedOffline: number };
  /** The month the account was added, the earliest month to show. */
  firstMonth: { y: number; m: number };
};

const toRow = (a: Attendance): AttendanceRow => ({
  ...a,
  offlineByName: a.offlineBy ? (db.staff.find((s) => s.id === a.offlineBy)?.fullName ?? null) : null,
  byAdmin: Boolean(a.offlineBy && a.offlineBy !== a.staffId),
  events: dayEvents(a),
});

/**
 * A field staff member's attendance for one month (month is 1–12). A past day
 * with no record is absent, counted from the day the account was added. Today
 * isn't absent until it's over.
 */
export async function getAttendanceMonth(staffId: string, year: number, month: number): Promise<AttendanceMonth> {
  if (supabaseEnabled) return live.getAttendanceMonth(staffId, year, month);
  await delay(200);
  const person = db.staff.find((s) => s.id === staffId);
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const rows = db.attendance.filter((a) => a.staffId === staffId && a.date.startsWith(prefix)).map(toRow);
  return buildMonth(rows, person?.createdAt ?? new Date().toISOString(), year, month);
}

/**
 * Lays out a month from its attendance records: a status for each day, and
 * the totals. Shared by the sample-data and Supabase versions.
 */
export function buildMonth(rows: AttendanceRow[], createdAt: string, year: number, month: number): AttendanceMonth {
  const today = todayKey();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const added = new Date(createdAt);
  const startKey = `${added.getFullYear()}-${pad(added.getMonth() + 1)}-${pad(added.getDate())}`;
  const count = new Date(year, month, 0).getDate();
  const prefix = `${year}-${pad(month)}-`;
  const records: Record<string, AttendanceRow> = {};
  for (const r of rows) records[r.date] = r;

  const stats = { worked: 0, absent: 0, missedOffline: 0 };
  const days = Array.from({ length: count }, (_, i) => {
    const date = `${prefix}${pad(i + 1)}`;
    const r = records[date];
    let status: DayStatus | null = null;
    if (r) {
      status = !r.offlineAt ? (date === today ? "live" : "forgot") : r.byAdmin ? "admin" : "worked";
      stats.worked++;
      if (status === "forgot" || status === "admin") stats.missedOffline++;
    } else if (date < today && date >= startKey) {
      status = "absent";
      stats.absent++;
    }
    return { date, status };
  });
  return { days, records, stats, firstMonth: { y: added.getFullYear(), m: added.getMonth() + 1 } };
}

/**
 * The latest moment of work in a day: the last visit's finish (or start, if
 * still onsite). The day can't end before this.
 */
export function lastActivity(a: Attendance): string | null {
  const to = a.offlineAt ?? new Date().toISOString();
  let last: string | null = null;
  for (const l of db.workLogs) {
    if (l.staffId !== a.staffId || l.startTime < a.onlineAt || l.startTime > to) continue;
    const t = l.endTime ?? l.startTime;
    if (!last || t > last) last = t;
  }
  return last;
}

/**
 * Ends a day for a field staff member who forgot to. The admin gives the time
 * they really stopped ("HH:MM", on the same day); the app also keeps who set
 * it and when. No location.
 */
export async function markOffline(attendanceId: string, time: string): Promise<void> {
  if (supabaseEnabled) return live.markOffline(attendanceId, time);
  await delay(300);
  const a = db.attendance.find((x) => x.id === attendanceId);
  if (!a) throw new Error("Attendance not found.");
  if (a.offlineAt) throw new Error("This day has already ended.");
  const onsite = db.workLogs.find((l) => l.staffId === a.staffId && l.endTime === null);
  if (onsite && a.date === todayKey()) {
    const t = db.tickets.find((x) => x.id === onsite.ticketId);
    throw new Error(`They're onsite on ${t?.ticketNo ?? "a job"}. Try again after the visit.`);
  }
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) throw new Error("Enter the time they stopped.");
  const [y, mo, d] = a.date.split("-").map(Number);
  const end = new Date(y, mo - 1, d, Number(m[1]), Number(m[2]));
  if (end.getTime() > Date.now()) throw new Error("That time hasn't come yet.");
  if (end.toISOString() <= a.onlineAt) throw new Error("That's before they started the day.");
  const last = lastActivity(a);
  if (last && end.toISOString() < last) throw new Error("That's before their last job finished.");
  a.offlineAt = end.toISOString();
  a.offlineLocation = null;
  a.offlineBy = ME;
  a.offlineSetAt = new Date().toISOString();
}
