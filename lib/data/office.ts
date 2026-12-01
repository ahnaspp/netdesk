// Data access for the office staff screens. Same rule as field.ts: pages only
// call these functions, so switching to Supabase changes this file only.

import * as db from "@/lib/data/mock-data";
import { delay, detail, newId, profile, summarise, type StaffProfile } from "@/lib/data/shared";
import type { Area, Customer, IssueType, Ticket, TicketDetail, TicketSummary, TicketType } from "@/lib/types";

const ME = db.DEMO_USERS.office;

export type OfficeTicket = TicketSummary & { assignee: StaffProfile | null };
export type OfficeTicketDetail = TicketDetail & {
  assignee: StaffProfile | null;
  createdByName: string;
};
export type FieldStaffOption = StaffProfile & { openTickets: number; workingNow: boolean };

const withAssignee = (t: TicketSummary): OfficeTicket => ({
  ...t,
  assignee: t.assignedTo ? profile(t.assignedTo) : null,
});

const digits = (s: string) => s.replace(/\D/g, "");

// Customers -----------------------------------------------------------------

/** Finds customers by landline ID, phone or name. */
export async function searchCustomers(query: string): Promise<(Customer & { areaName: string })[]> {
  await delay(200);
  const q = query.trim().toLowerCase();
  const qd = digits(q);
  if (q.length < 2) return [];
  return db.customers
    .filter(
      (c) =>
        (qd.length >= 3 && (c.customerId.includes(qd) || digits(c.phone).includes(qd))) ||
        c.name.toLowerCase().includes(q),
    )
    .slice(0, 8)
    .map((c) => ({ ...c, areaName: db.areas.find((a) => a.id === c.areaId)?.name ?? "" }));
}

export async function createCustomer(input: Customer): Promise<Customer> {
  await delay(300);
  const customer: Customer = {
    customerId: digits(input.customerId),
    name: input.name.trim(),
    phone: digits(input.phone),
    address: input.address.trim(),
    areaId: input.areaId,
  };
  if (!customer.customerId) throw new Error("Enter the landline ID.");
  if (db.customers.some((c) => c.customerId === customer.customerId)) {
    throw new Error("A customer with this landline ID already exists. Search for them instead.");
  }
  db.customers.push(customer);
  return customer;
}

/** Tickets still open for a customer, to warn about duplicate complaints. */
export async function getOpenTicketsForCustomer(customerId: string): Promise<OfficeTicket[]> {
  await delay(150);
  return db.tickets
    .filter((t) => t.customerId === customerId && ["open", "assigned", "in_progress"].includes(t.status))
    .map((t) => withAssignee(summarise(t.id)));
}

// Lookups -------------------------------------------------------------------

export async function getAreas(): Promise<Area[]> {
  await delay(50);
  return db.areas;
}

export async function getIssueTypes(): Promise<IssueType[]> {
  await delay(50);
  return db.issueTypes.filter((i) => i.isActive);
}

/** Active field staff with their current workload, area staff first. */
export async function getFieldStaff(areaId?: string): Promise<FieldStaffOption[]> {
  await delay(150);
  return db.staff
    .filter((s) => s.role === "field_staff" && s.isActive)
    .map((s) => ({
      ...profile(s.id),
      openTickets: db.tickets.filter(
        (t) => t.assignedTo === s.id && (t.status === "assigned" || t.status === "in_progress"),
      ).length,
      workingNow: db.workLogs.some((l) => l.staffId === s.id && l.endTime === null),
    }))
    .sort(
      (a, b) =>
        Number(b.areaId === areaId) - Number(a.areaId === areaId) || a.openTickets - b.openTickets,
    );
}

// Tickets -------------------------------------------------------------------

export async function listTickets(): Promise<OfficeTicket[]> {
  await delay();
  return db.tickets
    .map((t) => withAssignee(summarise(t.id)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getOfficeTicket(id: string): Promise<OfficeTicketDetail | null> {
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) return null;
  return {
    ...detail(id),
    assignee: t.assignedTo ? profile(t.assignedTo) : null,
    createdByName: profile(t.createdBy)?.fullName ?? "Unknown",
  };
}

export interface NewTicketInput {
  customerId: string;
  type: TicketType;
  issueTypeId: string | null;
  description: string;
  /** Field staff to assign, or null to assign later. */
  assignedTo: string | null;
  /** Enquiries answered on the call are closed straight away. */
  resolveNow: boolean;
  /** Agreed visit window, or nulls for no fixed time. */
  slotStart: string | null;
  slotEnd: string | null;
}

function nextTicketNo() {
  const max = Math.max(0, ...db.tickets.map((t) => Number(t.ticketNo.replace(/\D/g, "")) || 0));
  return `TK-${max + 1}`;
}

export async function createTicket(input: NewTicketInput): Promise<Ticket> {
  await delay(400);
  if (!input.description.trim()) throw new Error("Add a short description of the request.");
  if (input.type === "complaint" && !input.issueTypeId) throw new Error("Choose the type of complaint.");
  const now = new Date().toISOString();
  const resolved = input.type === "enquiry" && input.resolveNow;
  const ticketNo = nextTicketNo();
  const ticket: Ticket = {
    id: newId("t"),
    ticketNo,
    type: input.type,
    status: resolved ? "completed" : input.assignedTo ? "assigned" : "open",
    customerId: input.customerId,
    issueTypeId: input.type === "complaint" ? input.issueTypeId : null,
    description: input.description.trim(),
    createdBy: ME,
    assignedTo: resolved ? null : input.assignedTo,
    slotStart: resolved ? null : input.slotStart,
    slotEnd: resolved ? null : input.slotEnd,
    createdAt: now,
    closedAt: resolved ? now : null,
    itemsSubmittedAt: null,
  };
  db.tickets.push(ticket);
  return ticket;
}

/** Assigns or reassigns a ticket that nobody has started work on yet. */
export async function assignTicket(id: string, staffId: string): Promise<void> {
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "open" && t.status !== "assigned") {
    throw new Error("This ticket can't be reassigned because work has already started or it is closed.");
  }
  t.assignedTo = staffId;
  t.status = "assigned";
}

/** Changes the visit time, e.g. when the customer asks to reschedule. */
export async function updateSlot(id: string, slotStart: string | null, slotEnd: string | null): Promise<void> {
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "open" && t.status !== "assigned") {
    throw new Error("The visit time can't be changed once work has started or the ticket is closed.");
  }
  t.slotStart = slotStart;
  t.slotEnd = slotEnd;
}

export async function resolveEnquiry(id: string): Promise<void> {
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t || t.type !== "enquiry") throw new Error("Only enquiries can be resolved from the office.");
  t.status = "completed";
  t.closedAt = new Date().toISOString();
}

export async function cancelTicket(id: string): Promise<void> {
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error("Ticket not found");
  if (t.status === "in_progress") throw new Error("Work is in progress. Ask the field staff to finish the visit first.");
  if (t.status === "completed") throw new Error("Completed tickets can't be cancelled.");
  t.status = "cancelled";
  t.closedAt = new Date().toISOString();
}
