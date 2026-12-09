// Helpers shared by the field and office data layers. Mock only: when
// Supabase is connected, these joins become `select` queries with relations.

import * as db from "@/lib/data/mock-data";
import type { Staff, TicketDetail, TicketSummary } from "@/lib/types";

export const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));
export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export type StaffProfile = Staff & { areaName: string | null };

export function summarise(ticketId: string): TicketSummary {
  const t = db.tickets.find((x) => x.id === ticketId);
  if (!t) throw new Error("Ticket not found");
  const customer = db.customers.find((c) => c.id === t.customerId)!;
  return {
    ...t,
    customer,
    area: db.areas.find((a) => a.id === customer.areaId) ?? null,
    issueType: db.issueTypes.find((i) => i.id === t.issueTypeId) ?? null,
    plan: db.plans.find((p) => p.id === t.planId) ?? null,
    activeLog: db.workLogs.find((l) => l.ticketId === t.id && l.endTime === null) ?? null,
  };
}

export function detail(ticketId: string): TicketDetail {
  return {
    ...summarise(ticketId),
    workLogs: db.workLogs
      .filter((l) => l.ticketId === ticketId)
      .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    items: db.ticketItems
      .filter((i) => i.ticketId === ticketId)
      .map((i) => ({ ...i, item: db.items.find((x) => x.id === i.itemId)! })),
  };
}

/**
 * Adds the items used on one visit to a ticket's totals. Quantities from
 * several visits add up, so the ticket shows what was used on the whole job.
 */
export function addTicketItems(ticketId: string, rows: { itemId: string; quantity: number }[]) {
  for (const r of rows.filter((r) => r.quantity > 0)) {
    const existing = db.ticketItems.find((i) => i.ticketId === ticketId && i.itemId === r.itemId);
    if (existing) existing.quantity = Math.round((existing.quantity + r.quantity) * 100) / 100;
    else db.ticketItems.push({ id: newId("ti"), ticketId, itemId: r.itemId, quantity: r.quantity });
  }
}

/** Optical power is always negative in dBm; staff type it without the minus sign. */
export function normaliseOpticalPower(value: number): number {
  if (!Number.isFinite(value) || value === 0) throw new Error("Enter the optical power, e.g. 18.5.");
  const v = -Math.abs(value);
  if (v < -50) throw new Error("Check the optical power. It looks too low.");
  return Math.round(v * 100) / 100;
}

export function profile(staffId: string): StaffProfile {
  const s = db.staff.find((x) => x.id === staffId)!;
  return { ...s, areaName: db.areas.find((a) => a.id === s.areaId)?.name ?? null };
}

/** Signed-in user for a section. Later: read from the Supabase session. */
export async function getCurrentUser(section: keyof typeof db.DEMO_USERS): Promise<StaffProfile> {
  await delay(50);
  return profile(db.DEMO_USERS[section]);
}
