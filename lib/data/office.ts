// Data access for the office staff screens (admins use these too). Same rule
// as field.ts: pages only call these functions. With Supabase set up, each
// one calls its version in lib/data/live/office.ts; otherwise it runs on the
// sample data below.

import * as db from "@/lib/data/mock-data";
import * as live from "@/lib/data/live/office";
import { supabaseEnabled } from "@/lib/supabase/config";
import { byPlanName } from "@/lib/format";
import {
  addTicketItems,
  attendanceState,
  delay,
  detail,
  myAttendance,
  newId,
  profile,
  summarise,
  normaliseOpticalPower,
  todayKey,
  type MyAttendance,
  type StaffProfile,
} from "@/lib/data/shared";
import type {
  Area,
  Customer,
  EnquiryNote,
  IssueType,
  Item,
  Plan,
  Ticket,
  TicketDetail,
  TicketSummary,
  TicketType,
} from "@/lib/types";

import type { BsnlImportResult, BsnlOrder } from "@/lib/bsnl";

const ME = db.DEMO_USERS.office;

export type OfficeTicket = TicketSummary & { assignee: StaffProfile | null };
export type EnquiryNoteRow = EnquiryNote & { byName: string };
export type OfficeTicketDetail = TicketDetail & {
  assignee: StaffProfile | null;
  createdByName: string;
  itemsEditedByName: string | null;
  /** Enquiries: their history, oldest first. */
  notes: EnquiryNoteRow[];
  /** Linked enquiry or installation, for "Converted to" / "From enquiry". */
  linked: { id: string; ticketNo: string } | null;
};
export type FieldStaffOption = StaffProfile & { openTickets: number; workingNow: boolean; online: boolean };

const withAssignee = (t: TicketSummary): OfficeTicket => ({
  ...t,
  assignee: t.assignedTo ? profile(t.assignedTo) : null,
});

const digits = (s: string) => s.replace(/\D/g, "");
const OPEN_STATUSES = ["open", "assigned", "in_progress", "revisit"];

// Customers -----------------------------------------------------------------

const areaName = (areaId: string | null) => db.areas.find((a) => a.id === areaId)?.name ?? "";

export type CustomerRow = Customer & {
  areaName: string;
  planName: string | null;
  /** The plan's price, ₹. */
  planCost: number | null;
  openTickets: number;
  totalTickets: number;
};

function customerRow(c: Customer): CustomerRow {
  const mine = db.tickets.filter((t) => t.customerId === c.id);
  return {
    ...c,
    areaName: areaName(c.areaId),
    planName: db.plans.find((p) => p.id === c.planId)?.name ?? null,
    planCost: db.plans.find((p) => p.id === c.planId)?.cost ?? null,
    openTickets: mine.filter((t) => OPEN_STATUSES.includes(t.status)).length,
    totalTickets: mine.length,
  };
}

/** Finds customers by landline ID, mobile or name. */
export async function searchCustomers(query: string): Promise<CustomerRow[]> {
  if (supabaseEnabled) return live.searchCustomers(query);
  await delay(200);
  const q = query.trim().toLowerCase();
  const qd = digits(q);
  if (q.length < 2) return [];
  return db.customers
    .filter(
      (c) =>
        (qd.length >= 3 && ((c.landlineId ?? "").includes(qd) || digits(c.phone).includes(qd))) ||
        (c.name ?? "").toLowerCase().includes(q),
    )
    .slice(0, 8)
    .map(customerRow);
}

/**
 * Every customer, sorted by name. Supabase version: with thousands of
 * migrated customers, search and filter in the query and fetch a page at a
 * time instead of loading them all.
 */
export async function listCustomers(): Promise<CustomerRow[]> {
  if (supabaseEnabled) return live.listCustomers();
  await delay(200);
  return db.customers.map(customerRow).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCustomer(id: string): Promise<(CustomerRow & { tickets: OfficeTicket[] }) | null> {
  if (supabaseEnabled) return live.getCustomer(id);
  await delay(200);
  const c = db.customers.find((x) => x.id === id);
  if (!c) return null;
  return {
    ...customerRow(c),
    tickets: db.tickets
      .filter((t) => t.customerId === id)
      .map((t) => withAssignee(summarise(t.id)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

/** What the customer form sends. Optical power is recorded by field staff only. */
export type CustomerInput = Pick<
  Customer,
  "landlineId" | "name" | "phone" | "address" | "areaId" | "location" | "planId" | "opticalPower" | "planPeriod" | "email"
>;

function cleanCustomer(input: CustomerInput, editingId?: string): CustomerInput {
  const c: CustomerInput = {
    landlineId: digits(input.landlineId ?? "") || null,
    name: input.name.trim().replace(/\s+/g, " ").toUpperCase(),
    phone: digits(input.phone ?? "").slice(-10),
    address: input.address.trim(),
    areaId: input.areaId || null,
    location: input.location,
    planId: input.planId || null,
    planPeriod: input.planPeriod?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    opticalPower: input.opticalPower == null ? null : Math.round(normaliseOpticalPower(input.opticalPower) * 10) / 10,
  };
  if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) throw new Error("Check the email address.");
  if (!c.phone) throw new Error("Enter the mobile number.");
  if (c.phone.length !== 10) throw new Error("Enter a 10-digit mobile number.");
  if (c.landlineId && db.customers.some((x) => x.landlineId === c.landlineId && x.id !== editingId)) {
    throw new Error("Another customer already has this landline ID.");
  }
  return c;
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  if (supabaseEnabled) return live.createCustomer(input);
  await delay(300);
  const clean = cleanCustomer(input);
  const customer: Customer = {
    id: newId("c"),
    ...clean,
    opticalPowerAt: clean.opticalPower === null ? null : new Date().toISOString(),
  };
  db.customers.push(customer);
  return customer;
}

/** Updates a customer. A landline ID can be added once; after that it can't change. */
export async function updateCustomer(id: string, input: CustomerInput): Promise<void> {
  if (supabaseEnabled) return live.updateCustomer(id, input);
  await delay(300);
  const c = db.customers.find((x) => x.id === id);
  if (!c) throw new Error("Customer not found.");
  const clean = cleanCustomer({ ...input, landlineId: c.landlineId ?? input.landlineId }, id);
  if (clean.opticalPower !== c.opticalPower) {
    c.opticalPowerAt = clean.opticalPower === null ? null : new Date().toISOString();
  }
  Object.assign(c, clean);
}

/** Only customers with no tickets can be deleted, so ticket history stays complete. */
export async function deleteCustomer(id: string): Promise<void> {
  if (supabaseEnabled) return live.deleteCustomer(id);
  await delay(300);
  if (db.tickets.some((t) => t.customerId === id)) {
    throw new Error("Customers with jobs can't be deleted.");
  }
  const i = db.customers.findIndex((c) => c.id === id);
  if (i >= 0) db.customers.splice(i, 1);
}

/** Tickets still open for a customer, to warn about duplicates. */
export async function getOpenTicketsForCustomer(customerId: string): Promise<OfficeTicket[]> {
  if (supabaseEnabled) return live.getOpenTicketsForCustomer(customerId);
  await delay(150);
  return db.tickets
    .filter((t) => t.customerId === customerId && OPEN_STATUSES.includes(t.status))
    .map((t) => withAssignee(summarise(t.id)));
}

// Lookups -------------------------------------------------------------------

export async function getAreas(): Promise<Area[]> {
  if (supabaseEnabled) return live.getAreas();
  await delay(50);
  return db.areas;
}

export async function getIssueTypes(): Promise<IssueType[]> {
  if (supabaseEnabled) return live.getIssueTypes();
  await delay(50);
  return db.issueTypes.filter((i) => i.isActive);
}

export async function getPlans(): Promise<Plan[]> {
  if (supabaseEnabled) return live.getPlans();
  await delay(50);
  return db.plans.filter((p) => p.isActive).sort(byPlanName);
}

export async function getItems(): Promise<Item[]> {
  if (supabaseEnabled) return live.getItems();
  await delay(50);
  return db.items.filter((i) => i.isActive);
}

/** Active field staff with their current workload, area staff first. */
export async function getFieldStaff(areaId?: string): Promise<FieldStaffOption[]> {
  if (supabaseEnabled) return live.getFieldStaff(areaId);
  await delay(150);
  return db.staff
    .filter((s) => s.role === "field_staff" && s.isActive)
    .map((s) => ({
      ...profile(s.id),
      openTickets: db.tickets.filter(
        (t) => t.assignedTo === s.id && (t.status === "assigned" || t.status === "in_progress" || t.status === "revisit"),
      ).length,
      workingNow: db.workLogs.some((l) => l.staffId === s.id && l.endTime === null),
      online: attendanceState(s.id).state === "online",
    }))
    .sort(
      (a, b) =>
        Number(b.areaId === areaId) - Number(a.areaId === areaId) || a.openTickets - b.openTickets,
    );
}

// Tickets -------------------------------------------------------------------

export async function listTickets(): Promise<OfficeTicket[]> {
  if (supabaseEnabled) return live.listTickets();
  await delay();
  return db.tickets
    .map((t) => withAssignee(summarise(t.id)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Just these jobs, after a live update (see lib/useJobsLive.ts). */
export async function listTicketsByIds(ids: string[]): Promise<OfficeTicket[]> {
  if (supabaseEnabled) return live.listTicketsByIds(ids);
  return db.tickets.filter((t) => ids.includes(t.id)).map((t) => withAssignee(summarise(t.id)));
}

/** Jobs menu count: unassigned or revisit complaints and installations (not provision), plus enquiries due for follow-up. */
export async function getAttentionCount(): Promise<number> {
  const today = todayKey();
  if (supabaseEnabled) return live.getAttentionCount(today);
  const all = db.tickets;
  const unassigned = all.filter((t) => (t.type === "complaint" || t.type === "installation") && (t.status === "open" || t.status === "revisit")).length;
  const due = all.filter((t) => t.type === "enquiry" && t.status === "open" && t.followUpDate && t.followUpDate <= today).length;
  return unassigned + due;
}

const nameOf = (staffId: string | null) =>
  staffId ? (db.staff.find((s) => s.id === staffId)?.fullName ?? "Unknown") : null;

export async function getOfficeTicket(id: string): Promise<OfficeTicketDetail | null> {
  if (supabaseEnabled) return live.getOfficeTicket(id);
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) return null;
  const linkedId = t.convertedTo ?? t.convertedFrom;
  const linked = linkedId ? db.tickets.find((x) => x.id === linkedId) : undefined;
  return {
    ...detail(id),
    assignee: t.assignedTo ? profile(t.assignedTo) : null,
    createdByName: nameOf(t.createdBy) ?? "Unknown",
    itemsEditedByName: nameOf(t.itemsEditedBy),
    notes: db.enquiryNotes
      .filter((n) => n.ticketId === id)
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((n) => ({ ...n, byName: nameOf(n.by) ?? "Unknown" })),
    linked: linked ? { id: linked.id, ticketNo: linked.ticketNo } : null,
  };
}

export interface ProspectInput {
  name: string;
  phone: string;
  address: string;
  areaId: string | null;
}

export interface NewTicketInput {
  customerId: string | null;
  /** Enquiries without an existing customer. */
  prospect?: ProspectInput | null;
  type: TicketType;
  issueTypeId: string | null;
  /** Required for installations; also saved as the customer's plan. */
  planId: string | null;
  description: string;
  /** Field jobs: staff to assign, or null to assign later. */
  assignedTo: string | null;
  /** Field jobs: planned visit date as YYYY-MM-DD. */
  visitDate: string | null;
  /** Enquiries: next follow-up date, or null to close it straight away. */
  followUpDate: string | null;
  /** Installations: the enquiry being converted. */
  fromEnquiryId: string | null;
}

// Provision jobs come only from BSNL and keep the BSNL Request No.
const PREFIX: Record<TicketType, string> = { complaint: "CMP", installation: "INS", enquiry: "ENQ", provision: "BSNL" };

/** Each type is numbered on its own: CMP-1001, INS-1001, ENQ-1001… */
function nextTicketNo(type: TicketType) {
  const nums = db.tickets.filter((t) => t.type === type).map((t) => Number(t.ticketNo.replace(/\D/g, "")) || 0);
  return `${PREFIX[type]}-${Math.max(1000, ...nums) + 1}`;
}

function addNote(ticketId: string, kind: EnquiryNote["kind"], note: string, nextDate: string | null = null) {
  db.enquiryNotes.push({ id: newId("en"), ticketId, kind, note, nextDate, by: ME, at: new Date().toISOString() });
}

export async function createTicket(input: NewTicketInput): Promise<Ticket> {
  if (supabaseEnabled) return live.createTicket(input);
  await delay(400);
  const description = input.description.trim();
  let prospect: ProspectInput | null = null;
  if (!input.customerId) {
    if (input.type !== "enquiry") throw new Error("Choose the customer.");
    const name = (input.prospect?.name ?? "").trim().replace(/\s+/g, " ");
    const phone = digits(input.prospect?.phone ?? "").slice(-10);
    if (!name) throw new Error("Enter the customer's name.");
    if (phone.length !== 10) throw new Error("Enter a 10-digit mobile number.");
    prospect = {
      name,
      phone,
      address: (input.prospect?.address ?? "").trim(),
      areaId: input.prospect?.areaId || null,
    };
  }
  if (!description && input.type !== "installation") {
    throw new Error(input.type === "enquiry" ? "Add what the customer asked." : "Add a short description.");
  }
  if (input.type === "complaint" && !input.issueTypeId) throw new Error("Choose the complaint type.");
  if (input.type === "installation" && !input.planId) throw new Error("Choose the plan.");

  const from = input.fromEnquiryId ? db.tickets.find((t) => t.id === input.fromEnquiryId) : undefined;
  if (input.fromEnquiryId && (!from || from.type !== "enquiry" || from.status !== "open")) {
    throw new Error("This enquiry is already closed.");
  }

  const now = new Date().toISOString();
  const isEnquiry = input.type === "enquiry";
  const closedNow = isEnquiry && !input.followUpDate;
  const ticket: Ticket = {
    id: newId("t"),
    ticketNo: nextTicketNo(input.type),
    type: input.type,
    status: isEnquiry ? (closedNow ? "completed" : "open") : input.assignedTo ? "assigned" : "open",
    customerId: input.customerId,
    prospectName: prospect?.name ? prospect.name.trim().toUpperCase() : null,
    prospectPhone: prospect?.phone ?? null,
    prospectAddress: prospect?.address ?? null,
    prospectAreaId: prospect?.areaId ?? null,
    issueTypeId: input.type === "complaint" ? input.issueTypeId : null,
    planId: input.type === "installation" ? input.planId : null,
    description,
    createdBy: ME,
    assignedTo: isEnquiry ? null : input.assignedTo,
    visitDate: isEnquiry ? null : input.visitDate,
    createdAt: now,
    closedAt: closedNow ? now : null,
    opticalPower: null,
    itemsEditedBy: null,
    itemsEditedAt: null,
    followUpDate: isEnquiry ? input.followUpDate : null,
    convertedTo: null,
    convertedFrom: from ? from.id : null,
  };
  db.tickets.push(ticket);

  if (isEnquiry) {
    addNote(ticket.id, "created", description);
    if (closedNow) addNote(ticket.id, "closed", "Answered on the call.");
  }
  if (input.type === "installation") {
    const c = db.customers.find((x) => x.id === input.customerId);
    if (c) c.planId = input.planId;
  }
  if (from) {
    from.status = "completed";
    from.closedAt = now;
    from.followUpDate = null;
    from.convertedTo = ticket.id;
    if (!from.customerId && input.customerId) from.customerId = input.customerId;
    addNote(from.id, "converted", `Converted to ${ticket.ticketNo}.`);
  }
  return ticket;
}

/** Assigns or reassigns a field job that isn't onsite or closed. A revisit stays a revisit. */
export async function assignTicket(id: string, staffId: string): Promise<void> {
  if (supabaseEnabled) return live.assignTicket(id, staffId);
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "open" && t.status !== "assigned" && t.status !== "revisit") {
    throw new Error("Work has started or the job is closed.");
  }
  t.assignedTo = staffId;
  if (t.status === "open") t.status = "assigned";
}

/** Changes the visit date, e.g. when the customer asks to reschedule. */
export async function updateVisitDate(id: string, visitDate: string): Promise<void> {
  if (supabaseEnabled) return live.updateVisitDate(id, visitDate);
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error("Ticket not found");
  if (t.status !== "open" && t.status !== "assigned" && t.status !== "revisit") {
    throw new Error("Work has started or the job is closed.");
  }
  t.visitDate = visitDate;
}

const openEnquiry = (id: string) => {
  const t = db.tickets.find((x) => x.id === id);
  if (!t || t.type !== "enquiry") throw new Error("Enquiry not found.");
  if (t.status !== "open") throw new Error("This enquiry is closed.");
  return t;
};

/** Records a follow-up call and sets the next follow-up date. */
export async function addFollowUp(id: string, note: string, nextDate: string): Promise<void> {
  if (supabaseEnabled) return live.addFollowUp(id, note, nextDate);
  await delay();
  const t = openEnquiry(id);
  if (!note.trim()) throw new Error("Add a note.");
  if (!nextDate) throw new Error("Choose the next follow-up date.");
  t.followUpDate = nextDate;
  addNote(id, "follow_up", note.trim(), nextDate);
}

export async function closeEnquiry(id: string, note: string): Promise<void> {
  if (supabaseEnabled) return live.closeEnquiry(id, note);
  await delay();
  const t = openEnquiry(id);
  t.status = "completed";
  t.closedAt = new Date().toISOString();
  t.followUpDate = null;
  addNote(id, "closed", note.trim() || "Closed.");
}

/**
 * Office staff or an admin correct the items on a ticket after it's closed.
 * Replaces the ticket's totals and records who changed them.
 */
export async function correctTicketItems(id: string, rows: { itemId: string; quantity: number }[]): Promise<void> {
  if (supabaseEnabled) return live.correctTicketItems(id, rows);
  await delay(300);
  const t = db.tickets.find((x) => x.id === id);
  if (!t || t.type === "enquiry") throw new Error("Ticket not found");
  for (let i = db.ticketItems.length - 1; i >= 0; i--) if (db.ticketItems[i].ticketId === id) db.ticketItems.splice(i, 1);
  addTicketItems(id, rows);
  t.itemsEditedBy = ME;
  t.itemsEditedAt = new Date().toISOString();
}

export async function cancelTicket(id: string): Promise<void> {
  if (supabaseEnabled) return live.cancelTicket(id);
  await delay();
  const t = db.tickets.find((x) => x.id === id);
  if (!t) throw new Error("Ticket not found");
  if (t.status === "in_progress") throw new Error("Work is in progress. Ask the field staff to finish the visit first.");
  if (t.status === "completed") throw new Error("Completed jobs can't be cancelled.");
  t.status = "cancelled";
  t.closedAt = new Date().toISOString();
  t.followUpDate = null;
}

// Attendance ----------------------------------------------------------------
// Office staff start and end their day too, once a day, with no location.

const OFFICE_ME = db.DEMO_USERS.office;

export async function getMyOfficeAttendance(): Promise<MyAttendance> {
  if (supabaseEnabled) return live.getMyOfficeAttendance();
  await delay(150);
  return myAttendance(OFFICE_ME, null);
}

export async function startOfficeDay(): Promise<void> {
  if (supabaseEnabled) return live.startOfficeDay();
  await delay(300);
  const { state } = attendanceState(OFFICE_ME);
  if (state === "online") throw new Error("Your day has already started.");
  if (state === "ended") throw new Error("Your day has ended. Start again tomorrow.");
  db.attendance.push({
    id: newId("att"),
    staffId: OFFICE_ME,
    date: todayKey(),
    onlineAt: new Date().toISOString(),
    onlineLocation: null,
    offlineAt: null,
    offlineLocation: null,
    offlineBy: null,
    offlineSetAt: null,
  });
}

export async function endOfficeDay(): Promise<void> {
  if (supabaseEnabled) return live.endOfficeDay();
  await delay(300);
  const { state, record } = attendanceState(OFFICE_ME);
  if (state !== "online" || !record) throw new Error("Your day hasn't started.");
  record.offlineAt = new Date().toISOString();
  record.offlineBy = OFFICE_ME;
}

// BSNL ----------------------------------------------------------------------

/**
 * Brings pending BSNL orders in as jobs. See import_bsnl_orders() in
 * supabase/migrations/0007_bsnl_orders.sql; this is the sample-data version.
 */
export async function importBsnlOrders(
  orders: BsnlOrder[],
  complete: boolean,
  kinds: string[] = ["provision"],
): Promise<BsnlImportResult> {
  if (supabaseEnabled) return live.importBsnlOrders(orders, complete, kinds);
  await delay(400);
  const result: BsnlImportResult = { created: [], updated: 0, closed: 0, customers: 0, skipped: [] };
  const now = new Date().toISOString();
  const seen = new Set<string>();
  for (const o of orders) {
    if (!o.order_no) continue;
    seen.add(o.order_no);
    const details = {
      name: o.name || null,
      contact: o.mobile || null,
      address: o.address || null,
      cfs: o.cfs || null,
      taskOrderNo: o.task_order_no || null,
      workorderNo: o.workorder_no || null,
      priority: o.priority || null,
      faultType: o.fault_type || null,
    };
    const existing = db.tickets.find((t) => t.bsnl?.orderNo === o.order_no);
    if (existing?.bsnl) {
      Object.assign(existing.bsnl, {
        status: o.bsnl_status || existing.bsnl.status,
        deadline: o.deadline ?? existing.bsnl.deadline,
        syncedAt: now,
        closedAt: null,
      });
      result.updated++;
      continue;
    }
    const landline = digits(o.landline);
    let customer = landline ? db.customers.find((c) => c.landlineId === landline) : undefined;
    if (!customer) {
      if (o.mobile.length !== 10) {
        result.skipped.push({ order_no: o.order_no, reason: "No mobile number in BSNL." });
        continue;
      }
      const added: Customer = {
        id: newId("c"),
        landlineId: landline || null,
        name: o.name,
        phone: o.mobile,
        address: o.address,
        areaId: db.areas.find((a) => a.exchangeCode === o.exchange_code)?.id ?? null,
        location: null,
        planId: null,
        planPeriod: null,
        email: null,
        opticalPower: null,
        opticalPowerAt: null,
      };
      db.customers.push(added);
      customer = added;
      result.customers++;
    }
    const type: TicketType =
      o.kind === "fault" ? "complaint" : /new connection/i.test(o.task) ? "installation" : "provision";
    const ticket: Ticket = {
      id: newId("t"),
      ticketNo: o.order_no,
      type,
      status: "open",
      customerId: customer.id,
      issueTypeId:
        type === "complaint" && o.fault_type
          ? (db.issueTypes.find((i) => i.name.toLowerCase() === o.fault_type.toLowerCase())?.id ?? null)
          : null,
      planId: type === "installation" ? customer.planId : null,
      description: o.summary || o.task || "BSNL order",
      createdBy: ME,
      assignedTo: null,
      visitDate: todayKey(),
      createdAt: now,
      closedAt: null,
      opticalPower: null,
      itemsEditedBy: null,
      itemsEditedAt: null,
      followUpDate: null,
      convertedTo: null,
      convertedFrom: null,
      bsnl: {
        orderNo: o.order_no,
        kind: o.kind,
        task: o.task || null,
        status: o.bsnl_status || null,
        orderedAt: o.ordered_at,
        deadline: o.deadline,
        ...details,
        syncedAt: now,
        closedAt: null,
      },
    };
    db.tickets.push(ticket);
    result.created.push({ id: ticket.id, job_no: ticket.ticketNo, order_no: o.order_no });
  }
  if (complete) {
    for (const t of db.tickets) {
      if (t.bsnl && t.bsnl.status !== "CLOSED" && kinds.includes(t.bsnl.kind) && !seen.has(t.bsnl.orderNo)) {
        t.bsnl.status = "CLOSED";
        t.bsnl.closedAt = now;
        result.closed++;
      }
    }
  }
  return result;
}
