// Data access for the admin screens. Same rule as the other files in
// lib/data: pages only call these functions.
//
// IMPORTANT for the Supabase version: creating, deactivating and resetting
// passwords for staff must run on the server (a Route Handler or Server
// Action) with the service role key and supabase.auth.admin.* functions.
// Never call those from the browser, and never expose the service role key.

import * as db from "@/lib/data/mock-data";
import { delay, newId, profile, summarise, type StaffProfile } from "@/lib/data/shared";
import type { Area, IssueType, Item, ItemUnit, Plan, Role, TicketSummary } from "@/lib/types";

const ME = db.DEMO_USERS.admin;

export type StaffRow = StaffProfile & { openTickets: number; workingNow: boolean };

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

const row = (id: string): StaffRow => ({
  ...profile(id),
  openTickets: openTicketsFor(id).length,
  workingNow: db.workLogs.some((l) => l.staffId === id && l.endTime === null),
});

const openTicketsFor = (staffId: string) =>
  db.tickets.filter((t) => t.assignedTo === staffId && (t.status === "assigned" || t.status === "in_progress"));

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
  await delay();
  return db.staff
    .map((s) => row(s.id))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.fullName.localeCompare(b.fullName));
}

export async function getStaff(id: string): Promise<StaffRow | null> {
  await delay(150);
  const s = db.staff.find((x) => x.id === id);
  return s ? row(s.id) : null;
}

/**
 * Creates a staff login. In the Supabase version this calls a server route
 * that runs auth.admin.createUser({ phone: "+91" + phone, password,
 * phone_confirm: true }) so they can sign in with mobile number and password
 * without any SMS, then inserts the profiles row with the role and area.
 */
export async function createStaff(input: StaffInput & { password: string }): Promise<string> {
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
  });
  return id;
}

export async function updateStaff(id: string, input: StaffInput): Promise<void> {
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
 * Supabase version: auth.admin.updateUserById(id, { ban_duration: "876000h" }).
 */
export async function setStaffActive(id: string, active: boolean): Promise<{ unassigned: number }> {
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

/** Supabase version: a server route that calls auth.admin.updateUserById(id, { password }). */
export async function resetPassword(id: string, password: string): Promise<void> {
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
  await delay(200);
  return db.tickets
    .filter((t) => t.assignedTo === staffId)
    .map((t) => summarise(t.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Areas ---------------------------------------------------------------------

export type AreaRow = Area & { customers: number; fieldStaff: number };

export async function listAreas(): Promise<AreaRow[]> {
  await delay(150);
  return db.areas
    .map((a) => ({
      ...a,
      customers: db.customers.filter((c) => c.areaId === a.id).length,
      fieldStaff: db.staff.filter((s) => s.areaId === a.id && s.isActive).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveArea(id: string | null, name: string): Promise<void> {
  await delay(250);
  if (!clean(name)) throw new Error("Enter the area name.");
  if (db.areas.some((a) => sameName(a.name, name) && a.id !== id)) throw new Error("This area already exists.");
  if (id) db.areas.find((a) => a.id === id)!.name = clean(name);
  else db.areas.push({ id: newId("area"), name: clean(name) });
}

/** Areas can only be deleted while no customer or staff member uses them. */
export async function deleteArea(id: string): Promise<void> {
  await delay(250);
  if (db.customers.some((c) => c.areaId === id) || db.staff.some((s) => s.areaId === id)) {
    throw new Error("Customers or staff are linked to this area, so it can't be deleted. Rename it instead.");
  }
  const i = db.areas.findIndex((a) => a.id === id);
  if (i >= 0) db.areas.splice(i, 1);
}

// Items ---------------------------------------------------------------------

export async function listItems(): Promise<Item[]> {
  await delay(150);
  return [...db.items].sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

export async function saveItem(
  id: string | null,
  input: { name: string; unit: ItemUnit; isActive: boolean },
): Promise<void> {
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
  await delay(150);
  return [...db.issueTypes].sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

export async function saveIssueType(id: string | null, input: { name: string; isActive: boolean }): Promise<void> {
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
  await delay(150);
  return [...db.plans].sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

export async function savePlan(id: string | null, input: { name: string; isActive: boolean }): Promise<void> {
  await delay(250);
  if (!clean(input.name)) throw new Error("Enter the plan name.");
  if (db.plans.some((p) => sameName(p.name, input.name) && p.id !== id)) throw new Error("This plan already exists.");
  if (id) Object.assign(db.plans.find((p) => p.id === id)!, { name: clean(input.name), isActive: input.isActive });
  else db.plans.push({ id: newId("plan"), name: clean(input.name), isActive: true });
}
