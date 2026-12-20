// Data access for the field staff screens.
//
// Every screen talks to the data only through these functions. With Supabase
// set up, each one calls its version in lib/data/live/field.ts; otherwise it
// runs on the sample data below.

import * as db from "@/lib/data/mock-data";
import * as live from "@/lib/data/live/field";
import { supabaseEnabled } from "@/lib/supabase/config";
import {
  addTicketItems,
  attendanceState,
  checkRange,
  delay,
  detail,
  newId,
  normaliseOpticalPower,
  summarise,
  todayKey,
  myAttendance,
  type MyAttendance,
} from "@/lib/data/shared";
import type { GeoPoint, Item, ItemUnit, LatLng, TicketDetail, TicketSummary, WorkLog } from "@/lib/types";

const ME = db.DEMO_USERS.field;

/** Complaints and installations assigned to the signed-in field staff member. */
export async function getMyTickets(): Promise<TicketSummary[]> {
  if (supabaseEnabled) return live.getMyTickets();
  await delay();
  return db.tickets
    .filter((t) => t.assignedTo === ME && t.type !== "enquiry" && t.status !== "cancelled")
    .map((t) => summarise(t.id));
}

export async function getTicket(id: string): Promise<TicketDetail | null> {
  if (supabaseEnabled) return live.getTicket(id);
  await delay();
  const t = db.tickets.find((x) => x.id === id && x.assignedTo === ME);
  return t ? detail(t.id) : null;
}

export async function getActiveItems(): Promise<Item[]> {
  if (supabaseEnabled) return live.getActiveItems();
  await delay(100);
  return db.items.filter((i) => i.isActive);
}

/** Marks the staff member onsite: records the time and their location. */
export async function startWork(ticketId: string, location: GeoPoint): Promise<void> {
  if (supabaseEnabled) return live.startWork(ticketId, location);
  await delay();
  if (attendanceState(ME).state !== "online") throw new Error("Start your day first.");
  const t = db.tickets.find((x) => x.id === ticketId && x.assignedTo === ME);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "assigned" && t.status !== "revisit") throw new Error("This job can't be started.");
  if (db.workLogs.some((l) => l.ticketId === ticketId && l.endTime === null)) {
    throw new Error("You are already marked onsite for this ticket.");
  }
  const log: WorkLog = {
    id: newId("wl"),
    ticketId,
    staffId: ME,
    startTime: new Date().toISOString(),
    start: location,
    endTime: null,
    end: null,
    outcome: null,
    note: null,
  };
  db.workLogs.push(log);
  t.status = "in_progress";
}

/**
 * Records the end of a site visit with the items used on it, and moves the
 * ticket on. Items from several visits add up on the ticket.
 */
export async function finishWork(
  ticketId: string,
  location: GeoPoint,
  outcome: "completed" | "revisit",
  note: string,
  items: { itemId: string; quantity: number }[],
): Promise<void> {
  if (supabaseEnabled) return live.finishWork(ticketId, location, outcome, note, items);
  await delay(400);
  const t = db.tickets.find((x) => x.id === ticketId);
  const log = db.workLogs.find((l) => l.ticketId === ticketId && l.endTime === null);
  if (!t || !log) throw new Error("No visit in progress for this ticket.");
  const now = new Date().toISOString();
  log.endTime = now;
  log.end = location;
  log.outcome = outcome;
  log.note = note.trim() || null;
  addTicketItems(ticketId, items);
  if (outcome === "completed") {
    t.status = "completed";
    t.closedAt = now;
  } else {
    t.status = "revisit";
  }
}

const openTicketOf = (ticketId: string) => {
  const t = db.tickets.find((x) => x.id === ticketId && x.assignedTo === ME);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "assigned" && t.status !== "in_progress" && t.status !== "revisit") throw new Error("This job is closed.");
  return t;
};

/** Saves the customer's map location from a job. */
export async function updateCustomerLocation(ticketId: string, location: LatLng): Promise<void> {
  if (supabaseEnabled) return live.updateCustomerLocation(ticketId, location);
  await delay();
  const t = openTicketOf(ticketId);
  const c = db.customers.find((x) => x.id === t.customerId)!;
  c.location = { lat: location.lat, lng: location.lng };
}

/** Records optical power (dBm) on the job and as the customer's latest reading. */
export async function updateOpticalPower(ticketId: string, value: number): Promise<number> {
  if (supabaseEnabled) return live.updateOpticalPower(ticketId, value);
  await delay();
  const t = openTicketOf(ticketId);
  const v = normaliseOpticalPower(value);
  t.opticalPower = v;
  const c = db.customers.find((x) => x.id === t.customerId)!;
  c.opticalPower = v;
  c.opticalPowerAt = new Date().toISOString();
  return v;
}

export interface TodaySummary {
  firstName: string;
  installationsDone: number;
  complaintsClosed: number;
  /** Site visits finished today (a job needing two visits counts twice). */
  visitsToday: number;
  /** Average minutes on site for visits finished today, or null if none. */
  avgOnsiteMinutes: number | null;
}

/** Numbers for the "today" summary at the top of My tickets. */
export async function getTodaySummary(): Promise<TodaySummary> {
  if (supabaseEnabled) return live.getTodaySummary();
  await delay(150);
  const isToday = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();
  const mine = db.tickets.filter((t) => t.assignedTo === ME);
  const doneToday = mine.filter((t) => t.status === "completed" && isToday(t.closedAt));

  const finishedToday = db.workLogs.filter((l) => l.staffId === ME && l.endTime && isToday(l.endTime));
  const totalMinutes = finishedToday.reduce(
    (sum, l) => sum + (new Date(l.endTime!).getTime() - new Date(l.startTime).getTime()) / 60_000,
    0,
  );

  return {
    firstName: db.staff.find((s) => s.id === ME)!.fullName.split(" ")[0],
    installationsDone: doneToday.filter((t) => t.type === "installation").length,
    complaintsClosed: doneToday.filter((t) => t.type === "complaint").length,
    visitsToday: finishedToday.length,
    avgOnsiteMinutes: finishedToday.length ? Math.round(totalMinutes / finishedToday.length) : null,
  };
}

// Attendance ----------------------------------------------------------------

export type { MyAttendance } from "@/lib/data/shared";

export async function getMyAttendance(): Promise<MyAttendance> {
  if (supabaseEnabled) return live.getMyAttendance();
  await delay(150);
  const me = db.staff.find((s) => s.id === ME)!;
  return myAttendance(ME, db.areas.find((a) => a.id === me.areaId) ?? null);
}

const myArea = () => {
  const me = db.staff.find((s) => s.id === ME)!;
  const area = db.areas.find((a) => a.id === me.areaId);
  if (!area) throw new Error("You don't have an area yet. Ask your admin.");
  return area;
};

/** Starts the working day. Once a day, within range of the staff member's exchange. */
export async function goOnline(location: GeoPoint): Promise<void> {
  if (supabaseEnabled) return live.goOnline(location);
  await delay(400);
  const { state } = attendanceState(ME);
  if (state === "online") throw new Error("Your day has already started.");
  if (state === "ended") throw new Error("Your day has ended. Start again tomorrow.");
  checkRange(myArea(), location);
  db.attendance.push({
    id: newId("att"),
    staffId: ME,
    date: todayKey(),
    onlineAt: new Date().toISOString(),
    onlineLocation: location,
    offlineAt: null,
    offlineLocation: null,
    offlineBy: null,
    offlineSetAt: null,
  });
}

/** Ends the working day, within range of the exchange and with no visit in progress. */
export async function goOffline(location: GeoPoint): Promise<void> {
  if (supabaseEnabled) return live.goOffline(location);
  await delay(400);
  const { state, record } = attendanceState(ME);
  if (state !== "online" || !record) throw new Error("Your day hasn't started.");
  const onsite = db.workLogs.find((l) => l.staffId === ME && l.endTime === null);
  if (onsite) {
    const t = db.tickets.find((x) => x.id === onsite.ticketId);
    throw new Error(`Finish work on ${t?.ticketNo ?? "your current job"} first.`);
  }
  checkRange(myArea(), location);
  record.offlineAt = new Date().toISOString();
  record.offlineLocation = location;
  record.offlineBy = ME;
}

/** A closed job for the same customer, shown on the field job page. */
export type PastJob = {
  id: string;
  ticketNo: string;
  type: "complaint" | "installation";
  /** Complaint type, or plan for an installation. */
  title: string | null;
  closedAt: string;
  by: string | null;
  /** The note from the last visit, if any. */
  note: string | null;
  items: { name: string; quantity: number; unit: ItemUnit }[];
  opticalPower: number | null;
};

/**
 * The customer's earlier completed complaints and installations, newest first,
 * so field staff know the history before a visit. Read-only, any technician.
 */
export async function getPastJobs(ticketId: string): Promise<PastJob[]> {
  if (supabaseEnabled) return live.getPastJobs(ticketId);
  await delay(150);
  const current = db.tickets.find((t) => t.id === ticketId && t.assignedTo === ME);
  if (!current) return [];
  return db.tickets
    .filter((t) => t.customerId === current.customerId && t.id !== ticketId && t.type !== "enquiry" && t.status === "completed")
    .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""))
    .map((t) => {
      const lastLog = db.workLogs
        .filter((l) => l.ticketId === t.id && l.endTime)
        .sort((a, b) => b.startTime.localeCompare(a.startTime))[0];
      const totals = new Map<string, number>();
      for (const ti of db.ticketItems.filter((x) => x.ticketId === t.id)) {
        totals.set(ti.itemId, (totals.get(ti.itemId) ?? 0) + ti.quantity);
      }
      return {
        id: t.id,
        ticketNo: t.ticketNo,
        type: t.type as PastJob["type"],
        title:
          t.type === "complaint"
            ? (db.issueTypes.find((i) => i.id === t.issueTypeId)?.name ?? null)
            : (db.plans.find((p) => p.id === t.planId)?.name ?? null),
        closedAt: t.closedAt!,
        by: db.staff.find((s) => s.id === t.assignedTo)?.fullName ?? null,
        note: lastLog?.note ?? null,
        items: [...totals].map(([itemId, quantity]) => {
          const item = db.items.find((i) => i.id === itemId);
          return { name: item?.name ?? "Item", quantity, unit: item?.unit ?? ("nos" as ItemUnit) };
        }),
        opticalPower: t.opticalPower,
      };
    });
}
