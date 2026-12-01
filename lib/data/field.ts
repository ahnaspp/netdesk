// Data access for the field staff screens.
//
// Every screen talks to the data only through these functions. Right now they
// read and write the in-memory mock data; when Supabase is ready, replace the
// body of each function with a Supabase query and keep the same signature.
// No page or component needs to change.

import * as db from "@/lib/data/mock-data";
import { delay, detail, newId, summarise } from "@/lib/data/shared";
import type { GeoPoint, Item, TicketDetail, TicketSummary, WorkLog } from "@/lib/types";
import { needsItems } from "@/lib/types";

const ME = db.DEMO_USERS.field;

/** Tickets assigned to the signed-in field staff member. */
export async function getMyTickets(): Promise<TicketSummary[]> {
  await delay();
  return db.tickets
    .filter((t) => t.assignedTo === ME && t.status !== "cancelled")
    .map((t) => summarise(t.id));
}

/** Completed tickets that still need the items used to be entered. */
export async function getItemsPendingTickets(): Promise<TicketSummary[]> {
  const mine = await getMyTickets();
  return mine
    .filter(needsItems)
    .sort((a, b) => (a.closedAt ?? "").localeCompare(b.closedAt ?? ""));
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

/** Records the end of a site visit and moves the ticket on. */
export async function finishWork(
  ticketId: string,
  location: GeoPoint,
  outcome: "completed" | "revisit",
  note: string,
): Promise<void> {
  await delay();
  const t = db.tickets.find((x) => x.id === ticketId);
  const log = db.workLogs.find((l) => l.ticketId === ticketId && l.endTime === null);
  if (!t || !log) throw new Error("No visit in progress for this ticket.");
  const now = new Date().toISOString();
  log.endTime = now;
  log.end = location;
  log.outcome = outcome;
  log.note = note.trim() || null;
  if (outcome === "completed") {
    t.status = "completed";
    t.closedAt = now;
  } else {
    t.status = "assigned";
  }
}

/** Saves the items used on a completed ticket. Items are locked afterwards. */
export async function submitTicketItems(
  ticketId: string,
  rows: { itemId: string; quantity: number }[],
): Promise<void> {
  await delay(400);
  const t = db.tickets.find((x) => x.id === ticketId);
  if (!t) throw new Error("Ticket not found");
  if (t.itemsSubmittedAt) throw new Error("Items for this ticket were already submitted.");
  for (const r of rows.filter((r) => r.quantity > 0)) {
    db.ticketItems.push({ id: newId("ti"), ticketId, itemId: r.itemId, quantity: r.quantity });
  }
  t.itemsSubmittedAt = new Date().toISOString();
}

export interface TodaySummary {
  firstName: string;
  installationsDone: number;
  complaintsClosed: number;
  /** Share of today's visits that started within the agreed slot, or null if none had a slot. */
  slotAdherence: number | null;
  /** Average minutes on site for visits finished today, or null if none. */
  avgOnsiteMinutes: number | null;
}

/** Numbers for the "today" summary at the top of My tickets. */
export async function getTodaySummary(): Promise<TodaySummary> {
  await delay(150);
  const isToday = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();
  const mine = db.tickets.filter((t) => t.assignedTo === ME);
  const doneToday = mine.filter((t) => t.status === "completed" && isToday(t.closedAt));

  // Slot adherence: for each ticket with a slot whose first visit started
  // today, did that visit start before the slot ended?
  let withSlot = 0;
  let onTime = 0;
  for (const t of mine) {
    if (!t.slotEnd) continue;
    const first = db.workLogs
      .filter((l) => l.ticketId === t.id && l.staffId === ME)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
    if (!first || !isToday(first.startTime)) continue;
    withSlot++;
    if (first.startTime <= t.slotEnd) onTime++;
  }

  const finishedToday = db.workLogs.filter((l) => l.staffId === ME && l.endTime && isToday(l.endTime));
  const totalMinutes = finishedToday.reduce(
    (sum, l) => sum + (new Date(l.endTime!).getTime() - new Date(l.startTime).getTime()) / 60_000,
    0,
  );

  return {
    firstName: db.staff.find((s) => s.id === ME)!.fullName.split(" ")[0],
    installationsDone: doneToday.filter((t) => t.type === "installation").length,
    complaintsClosed: doneToday.filter((t) => t.type === "complaint").length,
    slotAdherence: withSlot ? Math.round((onTime / withSlot) * 100) : null,
    avgOnsiteMinutes: finishedToday.length ? Math.round(totalMinutes / finishedToday.length) : null,
  };
}
