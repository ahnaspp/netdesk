// Data access for the field staff screens.
//
// Every screen talks to the data only through these functions. Right now they
// read and write the in-memory mock data; when Supabase is ready, replace the
// body of each function with a Supabase query and keep the same signature.
// No page or component needs to change.

import * as db from "@/lib/data/mock-data";
import { addTicketItems, delay, detail, newId, normaliseOpticalPower, summarise } from "@/lib/data/shared";
import type { GeoPoint, Item, LatLng, TicketDetail, TicketSummary, WorkLog } from "@/lib/types";

const ME = db.DEMO_USERS.field;

/** Complaints and installations assigned to the signed-in field staff member. */
export async function getMyTickets(): Promise<TicketSummary[]> {
  await delay();
  return db.tickets
    .filter((t) => t.assignedTo === ME && t.type !== "enquiry" && t.status !== "cancelled")
    .map((t) => summarise(t.id));
}

export async function getTicket(id: string): Promise<TicketDetail | null> {
  await delay();
  const t = db.tickets.find((x) => x.id === id && x.assignedTo === ME);
  return t ? detail(t.id) : null;
}

export async function getActiveItems(): Promise<Item[]> {
  await delay(100);
  return db.items.filter((i) => i.isActive);
}

/** Marks the staff member onsite: records the time and their location. */
export async function startWork(ticketId: string, location: GeoPoint): Promise<void> {
  await delay();
  const t = db.tickets.find((x) => x.id === ticketId);
  if (!t) throw new Error("Ticket not found");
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
    t.status = "assigned";
  }
}

const openTicketOf = (ticketId: string) => {
  const t = db.tickets.find((x) => x.id === ticketId && x.assignedTo === ME);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "assigned" && t.status !== "in_progress") throw new Error("This job is closed.");
  return t;
};

/** Saves the customer's map location from a job. */
export async function updateCustomerLocation(ticketId: string, location: LatLng): Promise<void> {
  await delay();
  const t = openTicketOf(ticketId);
  const c = db.customers.find((x) => x.id === t.customerId)!;
  c.location = { lat: location.lat, lng: location.lng };
}

/** Records optical power (dBm) on the job and as the customer's latest reading. */
export async function updateOpticalPower(ticketId: string, value: number): Promise<number> {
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
